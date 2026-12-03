import { useEffect, useState } from 'react';

type Box = { top: number; height: number };

function read(): Box {
  const view = window.visualViewport;
  return view ? { top: view.offsetTop, height: view.height } : { top: 0, height: window.innerHeight };
}

// Den del af siden, man kan se. På mobil bliver den lavere, når tastaturet er
// oppe, og iOS skubber den ned over siden (top), når et felt får fokus. Et
// fast element med top og height herfra står derfor altid over tastaturet.
export function useVisualViewport(): Box {
  const [box, setBox] = useState(read);

  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const update = () => setBox(read());
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update);
    return () => {
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update);
    };
  }, []);

  return box;
}
