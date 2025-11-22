// Type declarations for opencc-js
declare module 'opencc-js' {
  interface ConverterOptions {
    from?: string;
    to?: string;
  }

  interface Converter {
    (text: string): string;
  }

  export function Converter(options: ConverterOptions): Converter;
  export function CustomConverter(options: any): Converter;
}
