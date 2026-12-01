export default function getAbsoluteHeightOfElement(el: HTMLElement): number {
  const styles = window.getComputedStyle(el);
  const margin = parseFloat(styles.marginTop) + parseFloat(styles.marginBottom);

  return Math.ceil(el.offsetHeight + margin); // excluding only margin
}
