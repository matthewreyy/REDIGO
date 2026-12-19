import type { RoleName } from '../types/redigo';

export const ROLE_LABELS: Record<RoleName, string> = {
  player: 'Player',
  host: 'Host',
  gor_manager: 'GOR Manager',
  admin: 'Admin',
};

export const ROLE_ROUTES: Record<RoleName, string> = {
  player: '/player',
  host: '/host',
  gor_manager: '/gor',
  admin: '/admin',
};

export const DEMO_ACCOUNTS: Array<{
  name: string;
  email: string;
  roleLabel: string;
}> = [
  { name: 'Andi Pratama', email: 'andi@mail.com', roleLabel: 'Player' },
  { name: 'Budi Santoso', email: 'budi@mail.com', roleLabel: 'Player + Host' },
  { name: 'Dewi Anggraini', email: 'dewi@mail.com', roleLabel: 'GOR Manager' },
  { name: 'Admin Redigo', email: 'admin@redigo.id', roleLabel: 'Admin' },
];
