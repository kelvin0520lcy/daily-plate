# Packaged foods and barcodes

Until Build 37 a barcode was only recognised when its food had been saved as a favourite. Now a label is needed at most once for each product.

## Order of lookup

1. **The diary.** The newest logged food with that barcode, with its label values and the last portion. Correct a label by logging it again or editing that meal. Deleting the only meal with a barcode forgets it.
2. **Favourites** with that barcode, if their label differs.
3. **Open Food Facts**, only when the phone has no match.
4. **The person**, by photo or by typing. Both choices are always on the page, also when camera access is declined.

A known product first shows the calories and protein of the portion, then the label values per 100 g on their own line.

A 12 digit UPC and the same number with a leading zero are one product. Nothing is saved until the meal is confirmed.

The barcode was already stored with each logged food. The lookup reads that, so there is no migration or new table, foods logged with a barcode in earlier builds are recognised, and backups and sync carry the barcodes in the same format as before.

## Open Food Facts

A scanned barcode is looked up at once. Typed digits wait for **Look up online**, because the start of a long code can look like a complete short one.

The request holds the barcode, the names of the wanted fields and a generic client name, `NutritionDiary/1.0`. It has no account, diary, device or contact details. As with any website, the service sees the phone's IP address. It asks apps to give a contact email in the client name, which is left out until someone chooses an address for it. It allows 15 product reads a minute for each address.

The records are written by volunteers. The app asks the person to check them against the pack, and treats a record without a name or calories, or with impossible values, as missing. Values for drinks are per 100 ml and are used as per 100 g.

Coverage on 31 December 2026, from its own search:

| | Malaysia | Singapore |
| --- | --- | --- |
| Products listed | 7,901 | 13,078 |
| Usable labels among the first 100 results | 64 | 85 |
| Chocolates listed, with a usable label | 22, 15 | 25, 20 |

The first results are not a random sample, so a typical product may do worse. A barcode is matched worldwide, so imported products can be found even when they are not listed for either country. Many local products will still need their label once.

The database is under the Open Database License, which requires credit and share-alike for a database derived from it. The result links to its product page. Single results are copied into a private diary and none are bundled or published. Get the licence reviewed before publishing a collection of these records. Product photos have a separate licence and are not used.
