import { defineConfig } from 'vitest/config';

// תוספת של Claude: בדיקות יחידה של פונקציות טהורות, בלי מסד נתונים (npm run test:unit)
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // env.ts דורש את המשתנים האלה גם כשלא ניגשים למסד
    env: {
      NODE_ENV: 'test',
      APP_TIMEZONE: 'Asia/Jerusalem',
      DATABASE_URL: 'postgresql://unused:unused@localhost:5432/unused',
      JWT_SECRET: 'unit-tests-secret-that-is-long-enough-1234',
    },
  },
});
