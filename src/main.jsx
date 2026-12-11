import {createRoot} from 'react-dom/client';
import {useState, useEffect} from 'react';
import {MessageProcessor} from '@a2ui/web_core';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {A2uiSurface, MarkdownContext} from '@a2ui/react';
import {renderMarkdown} from '@a2ui/markdown-it';

function Screen({messages}) {
  const [processor] = useState(() => {
    const p = new MessageProcessor([basicCatalog]);
    try { p.processMessages(messages); } catch (e) { console.error('A2UI_PROCESS_ERROR', e?.message || e); window.__a2uiError = String(e?.message || e); }
    return p;
  });
  const [surfaces, setSurfaces] = useState(() => Array.from(processor.model.surfacesMap.values()));
  useEffect(() => {
    const sync = () => setSurfaces(Array.from(processor.model.surfacesMap.values()));
    const a = processor.onSurfaceCreated(sync), b = processor.onSurfaceDeleted(sync);
    return () => { a.unsubscribe(); b.unsubscribe(); };
  }, [processor]);
  return <MarkdownContext.Provider value={renderMarkdown}><div id="screen" className="a2ui-container">{surfaces.map(s => <A2uiSurface key={s.id} surface={s} onError={e => console.error('A2UI_SURFACE_ERROR', e?.message || e)} />)}</div></MarkdownContext.Provider>;
}

const q = new URLSearchParams(location.search);
fetch(`./pairs/${q.get('pair')}.json`).then(r => r.json()).then(pair => {
  createRoot(document.getElementById('app')).render(<Screen messages={pair[q.get('v') || 'a']} />);
  window.__ready = true;
});
