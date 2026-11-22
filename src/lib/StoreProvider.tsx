import { useEffect } from "react";
import { useCreateStore, useProvideStore } from "tinybase/ui-react";
import { initMusicStore, musicStore, STORE_ID } from "./musicStore";

export const Store = () => {
  const store = useCreateStore(() => musicStore);

  useProvideStore(STORE_ID, store);

  useEffect(() => {
    void initMusicStore();
  }, []);

  return null;
};
