export function getVietnamDateISO(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getVietnamTimeStr(date = new Date()) {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatVietnamDateWithWeekday(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  // Tạo Date theo UTC để tránh lệch múi giờ khi lấy thứ
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const weekday = weekdays[dt.getUTCDay()];
  const dd = String(d).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return `${weekday}, ${dd}/${mm}/${y}`;
}

export function getExpenseAmount(expense) {
  if (!expense) return 0;
  if (expense.type === 'multi' && Array.isArray(expense.subItems)) {
    return expense.subItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }
  return Number(expense.amount) || 0;
}

export function formatVND(amount) {
  const num = Math.round(Number(amount) || 0);
  return num.toLocaleString('vi-VN') + 'đ';
}

export function formatNumberDots(value) {
  if (value === null || value === undefined || value === '') return '';
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('vi-VN');
}

export function parseNumberDots(input) {
  if (input === null || input === undefined) return '';
  return String(input).replace(/\D/g, '');
}

export function formatCompactVND(amount) {
  const num = Math.round(Number(amount) || 0);
  if (num >= 1000000) {
    const m = (num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 2).replace(/\.?0+$/, '');
    return `${m}tr`;
  }
  if (num >= 1000) {
    return `${Math.round(num / 1000)}k`;
  }
  return `${num}đ`;
}

/**
 * Tính toán chia tiền chi tiết & tối ưu hóa số lần chuyển khoản
 */
export function calculateSessionSplit(session) {
  const members = session.members || [];
  const expenses = session.expenses || [];

  const memberStats = {};
  members.forEach((m) => {
    memberStats[m.id] = {
      member: m,
      paid: 0,
      share: 0,
      balance: 0,
      breakdown: [], // Chi tiết từng khoản phải chịu
    };
  });

  let totalSpent = 0;

  expenses.forEach((exp) => {
    const amount = getExpenseAmount(exp);
    if (amount <= 0) return;

    totalSpent += amount;

    // Cộng tiền người đã trả trước (hỗ trợ người trả riêng cho từng mục con như Sân 1, Sân 2)
    if (exp.type === 'multi' && Array.isArray(exp.subItems)) {
      exp.subItems.forEach((sub) => {
        const subAmt = Number(sub.amount) || 0;
        const subPayerId = sub.payerId || exp.payerId;
        if (subAmt > 0 && subPayerId && memberStats[subPayerId]) {
          memberStats[subPayerId].paid += subAmt;
        }
      });
    } else if (exp.payerId && memberStats[exp.payerId]) {
      memberStats[exp.payerId].paid += amount;
    }

    // Chia đều cho những người tham gia khoản chi này
    const validParticipants = (exp.participantIds || []).filter((id) => memberStats[id]);
    if (validParticipants.length > 0) {
      const perPerson = amount / validParticipants.length;
      validParticipants.forEach((id) => {
        memberStats[id].share += perPerson;
        memberStats[id].breakdown.push({
          expenseId: exp.id,
          title: exp.title,
          shortLabel: exp.shortLabel || exp.title,
          amount: perPerson,
        });
      });
    }
  });

  const summaryList = Object.values(memberStats).map((stat) => ({
    ...stat,
    paid: Math.round(stat.paid),
    share: Math.round(stat.share),
    balance: Math.round(stat.paid - stat.share),
  }));

  // Thuật toán tối ưu hóa chuyển khoản (Greedy Cash Flow Minimization)
  const creditors = summaryList
    .filter((s) => s.balance > 100)
    .map((s) => ({ id: s.member.id, name: s.member.name, amount: s.balance }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = summaryList
    .filter((s) => s.balance < -100)
    .map((s) => ({ id: s.member.id, name: s.member.name, amount: Math.abs(s.balance) }))
    .sort((a, b) => b.amount - a.amount);

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount >= 100) {
      transfers.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amount: Math.round(transferAmount),
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount < 100) i++;
    if (creditor.amount < 100) j++;
  }

  return {
    totalSpent: Math.round(totalSpent),
    memberStats: summaryList,
    transfers,
  };
}

export function generateZaloSummary(session, result) {
  const lines = [];
  lines.push(`CHỐT SỔ: ${session.title.toUpperCase()}`);
  if (session.date) {
    lines.push(`Ngày: ${formatVietnamDateWithWeekday(session.date)}`);
  }
  lines.push(`Tổng chi: ${formatVND(result.totalSpent)} (${session.members.length} thành viên)`);
  lines.push('');
  lines.push('Chi tiết khoản chi:');

  session.expenses.forEach((exp) => {
    const amt = getExpenseAmount(exp);
    if (amt <= 0) return;
    if (exp.type === 'multi' && Array.isArray(exp.subItems)) {
      const subDetails = exp.subItems
        .filter((s) => (Number(s.amount) || 0) > 0)
        .map((s) => {
          const pName =
            session.members.find((m) => m.id === (s.payerId || exp.payerId))?.name || 'Chưa chọn';
          return `${s.name}: ${formatVND(s.amount)} (${pName} ứng)`;
        })
        .join('; ');
      lines.push(
        `- ${exp.title}: ${formatVND(amt)} [${subDetails}] (${exp.participantIds.length} người)`
      );
    } else {
      const payer = session.members.find((m) => m.id === exp.payerId)?.name || 'Chưa chọn';
      lines.push(
        `- ${exp.title}: ${formatVND(amt)} (${payer} ứng, ${exp.participantIds.length} người)`
      );
    }
  });

  lines.push('');
  if (result.transfers.length === 0) {
    lines.push('Mọi người đã sòng phẳng, không ai phải chuyển thêm!');
  } else {
    lines.push('CẦN CHUYỂN KHOẢN:');
    result.transfers.forEach((t) => {
      lines.push(`- ${t.fromName} -> ${t.toName}: ${formatVND(t.amount)}`);
    });
  }

  return lines.join('\n');
}
