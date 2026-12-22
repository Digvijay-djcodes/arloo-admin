# Changes needed outside the admin portal

The portal now works with State > District > Zone. Nothing outside this folder was changed, and nothing was
deployed. These are the changes the shop app, the driver app and the server still need.

## Before the portal is used by several admins

1. **Limit each role in the database.** Today `firestore.rules` gives every active admin full read and write
   access. The portal shows each admin only their own area, but that limit is only on the screen.
   - Put role, state, districts and zone in the admin's login (custom claims) from a Cloud Function.
   - Stamp `stateId`, `districtId` and `zoneId` on every order and shop first (item 3). Firestore refuses a
     list that contains anything the admin may not read, so the portal's lists must then filter by area too.
   - Do these together. Changing only the rules would leave every admin below Super with empty pages.
   - Collections to cover: `zones`, `zonePincodes`, `shopTerritory`, `pincodeDirectory`, `adminActivity`,
     `states`, `districts`, `rates`, `rateHistory`, `admins`, `kycInfo`, `delivery_partners`,
     `drivers` (with `vehicles` and `problems`), `driverLogins`, `driverSettings`.
2. **Close the open data.**
   - `/admins` can be read by anyone without logging in (names, emails, phones). Replace the Employee ID
     lookup with a Cloud Function that returns nothing but the login result.
   - `storage.rules`: any logged-in shop can read every shop's PAN, Aadhaar, GST and licence photos if it
     knows the file name. Allow only the owner and admins.
   - A shop can write its own `wallets` and `creditInfo`. Move these writes to the server, after checking the
     Razorpay signature.
   - A Gmail app password is written in the shop app's code. Revoke it, and send mail from the server.

## Zones and billing

3. **Stamp the zone on the server.** When an order is created, look up `shopTerritory/{uid}` (only if its
   `source` is `MANUAL`), else `zonePincodes/{pincode}`, and write `stateId`, `districtId`, `zoneId` on the
   order. Until then the portal works it out, and writes it when an admin first handles the order.
4. **Bill by the zone's district.** `billOrder` in `functions/src/rates.ts` uses the district in the shop's
   profile. If an admin puts the shop in a zone of another district, the bill still uses the old district's
   rate. The portal warns about this.
5. **One district list in the shop app.** There are two, with different numbers: Hyderabad is `06` in
   `IndiaLocation.kt` and `04` in `HomeFragment.kt`.
   - `IndiaLocation.kt` has one district twice ("Asifabad" `02` and "Kumuram Bheem" `12`) and does not have
     Jayashankar Bhupalpally.
   - Do not renumber: the numbers are ids in `rates`. Keep the `IndiaLocation.kt` numbers, retire `02`, add
     Jayashankar Bhupalpally as `34`, and use the same list in `HomeFragment.kt`.
   - Match India Post's "K.V.Rangareddy" to "Ranga Reddy".
6. **Mutton without a rate** is billed at `DEFAULT_MUTTON_ARLO` (Rs 1000/kg). Set a mutton rate for every
   district in the portal, then make the server wait for a rate instead of using the default.

## Orders and money

7. **Refunds.** The portal lists orders cancelled after payment and marks them as refunded. It moves no money:
   the refund is made by hand. Later, a function can call the Razorpay refund.
8. **New fields on orders** the apps can show: `rejectionReason`, `deliveryFailReason`, `refundStatus`.
9. **Settings.** The shop app does not read `system/config`, so the Settings page is not in the menu.
10. **Reset password** sends Firebase's email link. A temporary password needs a Cloud Function.

## Driver app

The portal has the review the driver app's server waits for: owners (with their zone), vehicles, drivers and an
owner's later licence. It also shows the owner's login, moves vehicles between zones and sets the commission.

11. **Let admins see the papers.** They are private files under `drivers/` in Storage, and `storage.rules` allows
    nobody to read them. Until this is added, the portal says that a photo cannot be opened, and the admin has
    to confirm that the papers were checked another way:

    ```
    match /drivers/{file=**} {
      allow read: if request.auth != null
        && firestore.get(/databases/(default)/documents/admins/$(request.auth.uid)).data.isActive == true;
      allow write: if false;
    }
    ```

    This was not deployed or tested. It lets every active admin read the papers of every area.
12. **Owners cannot sign up by themselves.** The driver app lets in only people who are already in Delivery
    Partners. For now an admin adds the owner, opens the owner's page and passes on the login ID and first
    password. Self-signup needs a new screen and function in the driver app.
13. **Automatic next vehicle.** The driver app has no accept or reject. It needs both, and a server function that
    offers the order to the next free vehicle of the zone (`zoneId` on `drivers/{owner}/vehicles/{id}`) after a
    reject or no answer, and tells the admin when there is none. Today the admin changes the driver by hand;
    deliveries that a driver could not make are listed under "Failed".
14. **Licence result.** `driverReviewed` sends no message when only `driverStatus` changes, so an owner who adds
    a licence later sees the result only when the app is opened.
15. The `driverPartnerBusy` function is reported to be live but is not in this copy of the driver code. Get it
    into the code before deploying driver functions from here.
