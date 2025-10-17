export const getInitials = (fullName: string) => {
  if (!fullName || fullName.trim() === '') return 'U';
  const names = fullName.trim().split(' ');
  const firstInitial = names[0]?.charAt(0).toUpperCase() || '';
  const secondInitial = names[1]?.charAt(0).toUpperCase() || '';
  return firstInitial + secondInitial || firstInitial;
};