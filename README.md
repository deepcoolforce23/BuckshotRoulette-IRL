# BuckshotRoulette-IRL
recreation of the buckshot roulette terminal defibrillator thing for use with an esp32

setup for esp32:

1. NETWORK SETUP
--------------------------------------------------
* Mode: The ESP32 should act as a WebSocket Server on port 81.
* Network: The ESP32 and the Phone must be on the same network. 
  - Option A (SoftAP): ESP32 creates its own Wi-Fi (e.g., "BuckshotGun"). Phone connects to it.
  - Option B (STA): ESP32 and Phone connect to the same home router.
* URL: ws://<ESP32_IP_ADDRESS>:81

2. DATA FLOW (APP <-> ESP32)
--------------------------------------------------
The app DOES send data to the ESP32 to handle the shell loading. 
The app generates the shell ratio and tells the gun what to load.

--- APP -> ESP32 (What the app sends to the gun) ---

1. Load Shells:
   Payload: {"type": "load", "live": 3, "blank": 2}
   Action: ESP32 should clear its current shell array, generate an array 
   with 3 "live" and 2 "blank", and SHUFFLE them.

--- ESP32 -> APP (What the gun sends to the app) ---

1. Shot Fired:
   Payload: {"type": "shot", "damage": 1, "self": false}
   - "damage": 1 for Live shell, 0 for Blank shell, 2 for Sawed-off live, -1 for Heal.
   - "self": true if the player shot themselves, false if they shot the opponent.
   
2. Gun Empty (Out of Shells):
   Payload: {"type": "empty"}
   Action: Triggers the app to generate a new ratio, run the loading 
   animation, and send a new "load" command back to the ESP32.

3. Handcuffs Used (Optional):
   Payload: {"type": "cuff"}
   Action: Tells the app to skip the opponent's next turn.

3. PHYSICAL TRIGGER LOGIC (ESP32 side)
--------------------------------------------------
When the trigger is pulled:
1. Check if the chambered shell is Live or Blank.
2. Check if the gun is pointed at Self or Opponent.
3. Send the "shot" payload.
4. Remove the shell from the array.
5. If the array is now empty, send the "empty" payload.

4. CAPACITOR (ANDROID) NOTES
--------------------------------------------------
Because the app is served over https://, Android blocks ws:// by default.
You MUST have this in capacitor.config.ts:
  android: { allowMixedContent: true }
