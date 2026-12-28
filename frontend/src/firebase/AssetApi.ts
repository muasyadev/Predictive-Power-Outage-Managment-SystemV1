import { ref, onValue } from "firebase/database";
import { isValidAsset, processAsset } from "../utils/assetUtils";
import type { ProcessedAsset, FirebaseAsset } from "../types/firebase";

import { database } from "./firebaseConfig";

export function subscribeToAssets(
  callback: (assets: ProcessedAsset[]) => void,
) {
  const assetsRef = ref(database, "assets");

  const unsubscribe = onValue(assetsRef, (snapshot) => {
    const data = snapshot.val();

    if (!data) {
      callback([]);
      return;
    }
    const raw = Object.values(data)[0];
    console.log("RAW ASSET KEYS:", Object.keys(raw as object));
    console.log("RAW ASSET SAMPLE:", JSON.stringify(raw, null, 2));

    const processedAssets: ProcessedAsset[] = Object.entries(data)
      .filter(([, asset]) => isValidAsset(asset))
      .map(([id, asset]) => processAsset(id, asset as FirebaseAsset));

    callback(processedAssets);
  });

  return unsubscribe;
}
