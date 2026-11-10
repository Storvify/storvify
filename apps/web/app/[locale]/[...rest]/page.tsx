import { notFound } from 'next/navigation';

// Adresser med flere led, som ingen side svarer til, får sidens egen 404 i
// stedet for Nexts standardside. Ét led fanges allerede af [doc].
export default function Rest() {
  notFound();
}
