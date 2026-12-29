import type { Site } from '@marea/schema';
import type { EditorStore } from '../shared/index.ts';

export interface Snapshot {
  site: Site;
  pastStates: ReturnType<EditorStore['temporal']['getState']>['pastStates'];
  futureStates: ReturnType<EditorStore['temporal']['getState']>['futureStates'];
}

export function takeSnapshot(store: EditorStore): Snapshot {
  const { pastStates, futureStates } = store.temporal.getState();
  return { site: store.getState().site, pastStates, futureStates };
}

export function restoreSnapshot(store: EditorStore, snapshot: Snapshot) {
  const history = store.temporal.getState();
  history.pause();
  store.setState({ site: snapshot.site, editing: null, editBase: null, full: false });
  history.resume();
  store.temporal.setState({
    pastStates: snapshot.pastStates,
    futureStates: snapshot.futureStates,
  });
}
