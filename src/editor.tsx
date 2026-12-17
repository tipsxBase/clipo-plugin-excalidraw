import { createRoot } from 'react-dom/client';
import {
  Excalidraw,
  exportToCanvas,
  getNonDeletedElements,
  restoreElements,
} from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';

import type { BinaryFiles } from '@excalidraw/excalidraw/types';

type Scene = {
  type: 'excalidraw';
  version: 2;
  elements: Parameters<typeof restoreElements>[0];
  appState?: { viewBackgroundColor: string };
  files: BinaryFiles;
};
declare global {
  interface Window {
    renderDrawing: (scene: Scene) => Promise<string>;
    mountEditor: (scene: Scene, change: (scene: Scene) => void) => Promise<void>;
  }
}

const root = createRoot(document.getElementById('editor'));
let generation = 0;

window.mountEditor = (scene, change) => {
  const elements = restoreElements(scene.elements, null);
  if (elements.length !== scene.elements.length) throw Error('Invalid scene');
  const background = scene.appState?.viewBackgroundColor ?? '#ffffff';
  const id = ++generation;
  let previous: string | undefined;
  return new Promise<void>((resolve) => {
    root.render(
      <Excalidraw
        key={id}
        langCode={navigator.language.startsWith('zh') ? 'zh-CN' : 'en'}
        initialData={{
          elements,
          files: scene.files,
          appState: { viewBackgroundColor: background },
          scrollToContent: true,
        }}
        UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, export: false } }}
        onLinkOpen={(_, event) => event.preventDefault()}
        validateEmbeddable={false}
        onChange={(items, state, files) => {
          if (id !== generation || state.isLoading) return;
          const live = items.filter((item) => !item.isDeleted);
          const signature = JSON.stringify([
            state.viewBackgroundColor,
            live.map((e) => [e.id, e.versionNonce]),
            Object.keys(files),
          ]);
          if (previous === undefined) {
            previous = signature;
            resolve();
            return;
          }
          if (signature === previous) return;
          previous = signature;
          const images: BinaryFiles = {};
          for (const item of live) {
            if (item.type === 'image' && item.fileId && files[item.fileId]) {
              images[item.fileId] = files[item.fileId];
            }
          }
          change({
            type: 'excalidraw',
            version: 2,
            elements: live,
            appState: { viewBackgroundColor: state.viewBackgroundColor },
            files: images,
          });
        }}
      />
    );
  });
};

window.renderDrawing = async (scene) => {
  const elements = getNonDeletedElements(restoreElements(scene.elements, null));
  if (!elements.length || elements.length !== scene.elements.length) throw Error('Empty drawing');
  const canvas = await exportToCanvas({
    elements,
    files: scene.files,
    appState: { ...scene.appState, exportBackground: true },
    maxWidthOrHeight: 3072,
  });
  return canvas.toDataURL('image/png');
};
