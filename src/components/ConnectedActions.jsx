import { Link } from 'react-router-dom';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

// A card of cross-feature actions. Each action is either a link (`to`) or a handler (`onClick`).
// `busy` is the key of the action that is currently running (or null); every button is disabled meanwhile.
export default function ConnectedActions({ title, description, actions, busy = null }) {
  const visible = (actions ?? []).filter(Boolean);
  if (visible.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-base">{title}</CardTitle>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2.5">
        {visible.map((action) => {
          const isBusy = busy === action.key;
          const content = (
            <>
              <ApperIcon
                name={isBusy ? 'LoaderCircle' : action.icon}
                size={15}
                className={isBusy ? 'animate-spin' : ''}
              />
              <span>{action.label}</span>
            </>
          );

          if (action.to) {
            return (
              <Button key={action.key} variant={action.variant ?? 'outline'} asChild>
                <Link to={action.to}>{content}</Link>
              </Button>
            );
          }

          return (
            <Button
              key={action.key}
              variant={action.variant ?? 'outline'}
              onClick={action.onClick}
              disabled={busy !== null}
            >
              {content}
            </Button>
          );
        })}
      </CardContent>
    </Card>
  );
}
