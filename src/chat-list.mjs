const normalize = (value) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim();
export const confirmedChatPlan = (chat) => chat.proposals?.find((p) => p.status === 'accepted');
export function filterChats(chats, mode, query = '') {
  const search = normalize(query);
  return chats.filter(
    (c) =>
      (mode === 'archived' ? c.archived : !c.archived) &&
      (mode !== 'requests' || c.request?.status === 'pending') &&
      (mode !== 'unread' || c.unread > 0) &&
      (mode !== 'dates' ||
        !!confirmedChatPlan(c) ||
        c.invitations?.some((d) => d.status === 'accepted')) &&
      (!search || normalize(c.profile.name).includes(search)),
  );
}
export function chatFilterCounts(chats) {
  return Object.fromEntries(
    ['all', 'requests', 'unread', 'dates', 'archived'].map((mode) => [
      mode,
      filterChats(chats, mode).length,
    ]),
  );
}
