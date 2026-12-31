import { useNavigate, useLocation } from 'react-router-dom';
import { useUser } from '../hooks/useUser';

export default function MobileNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useUser();

  const isParent = profile?.role === 'admin' || profile?.role === 'evaluator';
  const isCoaching = location.pathname.startsWith('/coaching');

  const coachingItems = [
    { path: '/coaching', icon: '\u2600\ufe0f', label: 'Today', match: null },
    { path: '/coaching/programs', icon: '\ud83c\udfaf', label: 'Programs', match: '/coaching/programs' },
    { path: '/coaching/history', icon: '\ud83d\udcdc', label: 'History', match: '/coaching/history' },
    { path: '/coaching/transformation', icon: '\u2728', label: 'Growth', match: '/coaching/transformation' },
    { path: '/coaching/journal', icon: '\ud83d\udcd3', label: 'Journal', match: '/coaching/journal' },
  ];

  const learnerItems = [
    { path: '/', icon: '\ud83c\udfe0', label: 'Home' },
    { path: '/checkin', icon: '\u2705', label: 'Check-in', match: '/checkin' },
    { path: '/journal', icon: '\ud83d\udcd4', label: 'Journal', match: '/journal' },
    { path: '/calculator', icon: '\ud83d\udcb0', label: 'Calc', match: '/calculator' },
  ];

  const parentItems = [
    { path: '/', icon: '\ud83c\udfe0', label: 'Home' },
    { path: '/admin/programs', icon: '\ud83d\udccb', label: 'Programs', match: '/admin' },
    { path: '/settings', icon: '\u2699\ufe0f', label: 'Settings', match: '/settings' },
    { path: '/help', icon: '\u2753', label: 'Help', match: '/help' },
  ];

  const items = isCoaching ? coachingItems : isParent ? parentItems : learnerItems;

  return (
    <nav className="mobile-nav">
      {items.map(item => {
        const active = item.match
          ? location.pathname.startsWith(item.match)
          : location.pathname === item.path || (item.path === '/coaching' && location.pathname === '/coaching');
        return (
          <button key={item.path} onClick={() => navigate(item.path)}
            className={'mobile-nav-item' + (active ? ' active' : '')}>
            <span className="mobile-nav-icon">{item.icon}</span>
            <span className="mobile-nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
