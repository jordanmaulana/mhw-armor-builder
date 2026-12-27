import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";

import { fetchCatalog } from "@/features/builder/api";
import { gameAtom } from "@/features/builder/state";

// ponytail: whole catalog (~4.4k rows for World, ~2.5k for Wilds) in one go, filtered in the
// browser. Move search to the API if the dataset grows past what a phone wants up front. One
// query per game, so switching back is instant.
export function useCatalog() {
  const game = useAtomValue(gameAtom);
  return useQuery({
    queryKey: ["catalog", game],
    queryFn: () => fetchCatalog(game),
    staleTime: Infinity,
  });
}
