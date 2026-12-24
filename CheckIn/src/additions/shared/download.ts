// תוספת של Claude: הורדת קובץ מהשרת (למשל ייצוא שכר), עם השם שהשרת נתן לו.
import api from '../../api/axiosInstance';

export async function downloadFile(url: string, fallbackName: string): Promise<void> {
    const response = await api.get<Blob>(url, { responseType: 'blob' });
    const disposition: string = response.headers['content-disposition'] ?? '';
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
    const plain = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
    const name = encoded ? decodeURIComponent(encoded) : plain ?? fallbackName;

    const link = document.createElement('a');
    link.href = URL.createObjectURL(response.data);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
