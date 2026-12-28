export function computeSupportKPIs(tickets) {
  return {
    total: tickets.length,
    newCount: tickets.filter((t) => t.status === 'New').length,
    inProgress: tickets.filter((t) => t.status === 'In Progress' || t.status === 'Open' || t.status === 'Waiting for Response').length,
    resolved: tickets.filter((t) => t.status === 'Resolved').length,
    closed: tickets.filter((t) => t.status === 'Closed').length,
  };
}
