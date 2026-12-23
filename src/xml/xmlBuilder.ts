import { XmlElement } from './xmlElement';

/**
 * XML Builder class for constructing XML documents with matchers
 */
export class XmlBuilder {
  private root: XmlElement;

  constructor(_version: string, _charset: string, rootElement: string) {
    this.root = new XmlElement(rootElement);
  }

  public build(callback: (doc: XmlElement) => void): string {
    callback(this.root);

    // JSON.stringify turns a Map into {}, which would drop the element attributes
    return JSON.stringify(this, (_key, value) =>
      value instanceof Map ? Object.fromEntries(value) : value,
    );
  }
}
