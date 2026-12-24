import type { AuthUser } from '../../common/auth';
import { audit } from '../../common/audit'; // תוספת של Claude
import { currentMonthKey } from '../../common/dates';
import { notFound } from '../../common/errors';
import { prisma } from '../../common/prisma';
import { pendingRates, rateForMonth, ratesForMonth, scheduleRate } from '../../common/salary-rates';
import { getTeamMemberOrThrow } from '../../common/team-access';

export async function getMyTeam(user: AuthUser) {
  const team = await prisma.team.findUnique({
    where: { id: user.teamId ?? -1 },
    include: { leader: { select: { id: true, name: true } }, _count: { select: { members: true } } },
  });
  if (!team) throw notFound('אינך משויך/ת לצוות');
  const isLeader = team.leaderId === user.id;
  return {
    id: team.id,
    name: team.name,
    leader: team.leader,
    memberCount: team._count.members,
    ...(isLeader ? { joinCode: team.joinCode } : {}),
  };
}

export async function listMembers(leader: AuthUser, onlyMissingSalary: boolean) {
  const members = await prisma.user.findMany({
    where: { teamId: leader.teamId ?? -1, ...(onlyMissingSalary ? { hourlyRate: null } : {}) },
    select: { id: true, name: true, email: true, role: true, hourlyRate: true, createdAt: true },
  });
  const ids = members.map((m) => m.id);
  const rates = await ratesForMonth(members, currentMonthKey());
  const pending = await pendingRates(ids);
  return members
    .map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      role: m.role,
      salary: rates.get(m.id) ?? null,
      salaryMissing: rates.get(m.id) === null,
      nextSalary: pending.get(m.id)?.salary ?? null,
      nextSalaryFrom: pending.get(m.id)?.from ?? null,
      joinedAt: m.createdAt.toISOString(),
    }))
    // New employees without a rate come first, then alphabetical.
    .sort((a, b) => Number(b.salaryMissing) - Number(a.salaryMissing) || a.name.localeCompare(b.name, 'he'));
}

export async function updateSalary(leader: AuthUser, memberId: number, salary: number) {
  const member = await getTeamMemberOrThrow(leader, memberId);
  await scheduleRate(member, salary);
  await audit({ actor: leader, action: 'HOURLY_RATE_CHANGED', entityType: 'User', entityId: member.id, details: { salary } });
  // Reload: a new employee's first rate is written straight to the user.
  const updated = await prisma.user.findUniqueOrThrow({ where: { id: member.id }, select: { id: true, hourlyRate: true } });
  const pending = (await pendingRates([member.id])).get(member.id);
  return {
    id: member.id,
    name: member.name,
    salary: await rateForMonth(updated),
    nextSalary: pending?.salary ?? null,
    nextSalaryFrom: pending?.from ?? null,
  };
}
