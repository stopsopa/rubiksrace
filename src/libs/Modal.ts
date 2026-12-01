import thFactory from "./thFactory.ts";

const th = thFactory(`Modal.ts`);

// https://blog.webdevsimplified.com/2023-04/html-dialog/
export default class Modal {
  element: HTMLDialogElement;

  constructor(element: HTMLDialogElement) {
    if (!(element instanceof HTMLDialogElement)) {
      throw th(`element is not a <dialog> DOM element`);
    }

    this.element = element;
  }

  show() {
    this.element.showModal();
  }

  hide() {
    this.element.close();
  }
}
