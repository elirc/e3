declare module "bcryptjs" {
  export function hash(input: string, saltRounds: number): Promise<string>;
  export function compare(input: string, encrypted: string): Promise<boolean>;
}
