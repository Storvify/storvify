import { LOGO, LOGO_DARK } from '../../lib/brand';

/** Storvify-logoet: den lyse udgave på creme, den mørke i mørk visning. */
export function Logo({ className }: { className: string }) {
  return (
    <>
      <img src={LOGO} alt="Storvify" className={`${className} dark:hidden`} />
      <img src={LOGO_DARK} alt="Storvify" className={`${className} not-dark:hidden`} />
    </>
  );
}
