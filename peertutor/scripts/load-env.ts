import { config } from "dotenv";

// Stesso ordine di precedenza di Next: .env.local vince su .env.
// Le variabili già presenti nell'ambiente non vengono sovrascritte.
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });
