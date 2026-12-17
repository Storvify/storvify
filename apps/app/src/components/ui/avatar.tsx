import { useState } from 'react';
import { initials } from '@storvify/shared';
import { UserIcon } from '../icons';

// Brugerens rundede billede: profilbilledet, ellers initialerne, ellers et
// ikon. Kan billedet ikke hentes (fx en udløbet signeret URL), vises
// initialerne. Størrelse og skrift kommer fra className.
export function Avatar({
  name,
  url,
  className,
  iconClassName = 'size-1/2',
}: {
  name: string | null;
  url: string | null;
  className: string;
  iconClassName?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-bold text-secondary-content ${className}`}
    >
      {url && failed !== url ? (
        <img src={url} alt="" onError={() => setFailed(url)} className="size-full object-cover" />
      ) : name ? (
        initials(name)
      ) : (
        <UserIcon className={iconClassName} />
      )}
    </span>
  );
}
