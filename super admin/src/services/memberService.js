export function computeMemberKPIs(members) {
  return {
    total: members.length,
    superAdmin: members.filter((m) => m.role === 'Super Admin').length,
    admin: members.filter((m) => m.role === 'Admin').length,
    active: members.filter((m) => m.status === 'Active').length,
    inactive: members.filter((m) => m.status === 'Inactive').length,
  };
}

export function generateNextMemberId(members) {
  const maxNum = members.reduce((max, m) => {
    const match = String(m.id).match(/MEM-(\d+)/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `MEM-${String(maxNum + 1).padStart(3, '0')}`;
}
