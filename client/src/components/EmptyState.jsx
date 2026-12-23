import { Inbox } from 'lucide-react';

export default function EmptyState({ title, description, icon: Icon = Inbox }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        <Icon size={20} />
      </div>
      <h3 className="empty-state-title">{title}</h3>
      {description ? <p className="empty-state-text">{description}</p> : null}
    </div>
  );
}
