import { useEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import { INITIAL_STATE, TeachingRecorder, type RecResult, type RecState } from '../features/screen-recorder/recorder';

/** نمونهٔ یکتای ضبط‌کننده را نگه می‌دارد و وضعیت آن را به React می‌دهد */
export function useRecorder(getStage: () => Konva.Stage | null, getBg: () => string, onDone: (r: RecResult) => void) {
  const [state, setState] = useState<RecState>(INITIAL_STATE);
  const cb = useRef({ getStage, getBg, onDone });
  cb.current = { getStage, getBg, onDone };
  const rec = useRef<TeachingRecorder>();
  rec.current ??= new TeachingRecorder({
    getStage: () => cb.current.getStage(), getBg: () => cb.current.getBg(),
    onState: setState, onDone: (r) => cb.current.onDone(r),
  });
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (rec.current!.state.status === 'recording' || rec.current!.state.status === 'paused') { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  return { state, rec: rec.current };
}
