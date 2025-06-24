# XER File Version Support

## Issue Summary
The `xer-parser` library currently only supports **XER version 23.12**. This is a limitation of the library itself, not our application.

## What XER Versions Are
XER (Xerces) files are Primavera P6 export formats. Each P6 version exports with a specific XER version:
- P6 Version 18.8 → XER Version 18.8
- P6 Version 19.12 → XER Version 19.12  
- P6 Version 20.12 → XER Version 20.12
- P6 Version 23.12 → XER Version 23.12

## How to Export Compatible XER Files
To create XER files that work with our application:

1. **Open Primavera P6**
2. **Go to File > Export**
3. **Select XER Format**
4. **Choose Version 23.12** from the format dropdown
5. **Export your project**

## Error Handling
Our application now provides helpful error messages when unsupported XER versions are uploaded:
- Detects the XER version from the ERMHDR line
- Shows specific version information
- Provides export instructions for users

## Technical Details
The XER version is stored in the first few lines of the file:
```
ERMHDR	23.12	Lang=EN	Charset=...
```

The `xer-parser` library checks this version and only processes files with version 23.12.

## Future Improvements
To support more XER versions, we could:
1. Find or create a more comprehensive XER parser
2. Write our own parser for common XER structures
3. Convert XER files to a standardized format
4. Use Primavera's official SDK (requires licensing)

## Workaround for Users
If users have newer P6 versions but need version 23.12 XER files:
1. Export from P6 using the 23.12 format option
2. Use P6's built-in format conversion tools
3. Contact their P6 administrator for properly formatted exports