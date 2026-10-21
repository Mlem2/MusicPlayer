import {
  useAddRowCallback,
  useCreateMergeableStore,
  useDelRowCallback,
  useProvideStore,
  useRow,
  useSetPartialRowCallback,
  useSortedRowIds,
} from "tinybase/ui-react";
import { createMusicStore, MusicMetadata, STORE_ID } from "./PlaceholderData";

export {
  MusicMetadata,
  STORE_ID,
  useAddRowCallback,
  useDelRowCallback,
  useRow,
  useSetPartialRowCallback,
  useSortedRowIds,
};

export const Store = ({ onReady }: { onReady?: () => void }) => {
  const store = useCreateMergeableStore(() => createMusicStore());

  useProvideStore(STORE_ID, store);

  return null;
};
