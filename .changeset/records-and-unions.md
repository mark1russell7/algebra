---
"@mark1russell7/structures": patch
---

The catalog gets records, codecs of unions and lenses. The function `record` gives the structure of a record from one structure for each field: it has the highest level that all fields have, also in the types. The function `recordType` gives the domain, the shared structures and one lens for each field. The function `sumCodec` gives the codec of a union. The function `match` refuses a tag with no function, also the tag `constructor`, which each object inherits.
