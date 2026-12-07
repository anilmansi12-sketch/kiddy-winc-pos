// Backwards-compatibility shim.
// Barcodes (CODE128) have been replaced by QR codes. The serial-number
// format is unchanged, and the stored data field is still `barcode`
// (it holds the serial number, e.g. "8901000102"). New code should
// import from './serial' instead.
export * from './serial';
