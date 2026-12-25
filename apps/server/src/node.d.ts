declare module "node:crypto" {
  export interface ChavePublica {
    readonly type: string;
  }
  export class X509Certificate {
    constructor(pem: string);
    readonly validFrom: string;
    readonly validTo: string;
    readonly subjectAltName: string | undefined;
    readonly publicKey: ChavePublica;
    readonly ca: boolean;
    checkIssued(emissor: X509Certificate): boolean;
    verify(chave: ChavePublica): boolean;
  }
  export function verify(algoritmo: string, dados: Uint8Array, chave: ChavePublica, assinatura: Uint8Array): boolean;
}
