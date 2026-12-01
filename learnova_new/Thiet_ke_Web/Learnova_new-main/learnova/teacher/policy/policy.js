import { initLegalPage } from "../../assets/js/legal.js";
import { initLegalExtras } from "../../assets/js/legal-extras.js";

export function init(root) {
  const base = initLegalPage(root);
  const extras = initLegalExtras(root, "policy"); // mục lục thả xuống (mobile) + hộp đồng ý
  return () => {
    if (typeof base === "function") base();
    extras();
  };
}
