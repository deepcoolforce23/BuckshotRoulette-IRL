# BuckshotRoulette-IRL
recreation of the buckshot roulette terminal defibrillator thing for use with an esp32

setup for esp32:

==================================================
BUCKSHOT ROULETTE - ESP32 INTEGRATION GUIDE
==================================================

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
   Payload: {"type": "shot", "damage": X, "self": true/false}
   - "self": true if the player shot themselves, false if they shot the opponent.
   - "damage": 
     * 1  = Standard Live Shell (Removes 1 HP)
     * 0  = Blank Shell (Removes 0 HP)
     * 2  = Sawed-off Live Shell (Removes 2 HP)
     * -1 = Regular Heal (e.g., Cigarettes, adds 1 HP up to max)

2. Gun Empty (Out of Shells):
   Payload: {"type": "empty"}
   Action: Triggers the app to generate a new ratio, run the loading 
   animation, and send a new "load" command back to the ESP32.

3. Medicine Used (50/50 Chance Item):
   Payload: {"type": "use_medicine"}
   Action: App plays the medicine sound. Then 50% chance to heal 2 HP, 
   50% chance to take 1 damage. If HP hits 0, the app triggers the winner screen.

4. Inverter Used:
   Payload: {"type": "use_inverter"}
   Action: App plays the inverter sound. (Shell logic flipping is handled by the ESP32).

5. Burner Phone Used:
   Payload: {"type": "use_burner_phone"}
   Action: App plays the burner phone sound. (Revealing the shell is handled by the ESP32).

6. Shotgun Pumped / Racked:
   Payload: {"type": "pump_shotgun"}
   Action: App plays the racking shotgun sound effect. (Trigger this physically on the prop when pumped).

7. Handcuffs Used (Optional):
   Payload: {"type": "cuff"}
   Action: Tells the app to skip the opponent's next turn. (Currently only available 
   via the app's debug menu, but you can add a physical button to trigger this).

3. PHYSICAL TRIGGER LOGIC (ESP32 side)
--------------------------------------------------
When the trigger is pulled:
1. Check if the chambered shell is Live or Blank.
2. Check if the gun is pointed at Self or Opponent.
3. Check if the Sawed-off barrel is active (damage = 2).
4. Send the "shot" payload with the correct damage value.
5. Remove the shell from the array.
6. If the array is now empty, send the "empty" payload.

4. CAPACITOR (ANDROID) NOTES
--------------------------------------------------
Because the app is served over https://, Android blocks ws:// by default.
You MUST have this in capacitor.config.ts:
  android: { allowMixedContent: true }
