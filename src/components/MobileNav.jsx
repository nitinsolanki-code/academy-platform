import { useNavigate, useLocation } from 'react-router-dom';
import { useUser } from '../hooks/useUser';

export default function MobileNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useUser();

  const isParent = profile?.role === 'admin' || profile?.role === 'evaluator';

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

  const items = isParent ? parentItems : learnerItems;

  return (
    <nav className="mobile-nav">
      {items.map(item => {
        const active = item.match
          ? location.pathname.startsWith(item.match)
          : location.pathname === item.path;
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
