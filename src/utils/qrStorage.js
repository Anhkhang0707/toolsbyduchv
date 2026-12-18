export function normalizeMemberKey(name) {
  return String(name || '').trim().toLowerCase();
}

export function getMemberQr(memberQrs, name) {
  if (!memberQrs || !name) return '';
  return memberQrs[normalizeMemberKey(name)] || '';
}

/**
 * Nén và resize ảnh QR về tối đa 420x420px trên nền trắng để lưu localStorage nhẹ mà vẫn quét cực nét.
 */
export function compressQrImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Không có tệp ảnh'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải ảnh hợp lệ'));
      img.onload = () => {
        const maxSize = 720;
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL('image/jpeg', 0.92));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
