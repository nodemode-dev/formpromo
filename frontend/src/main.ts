import { startApp } from './app/app';
import { hideBrowserMenu } from './ui/browser-menu';
import { startLanguage, startPageTranslator } from './ui/i18n';
import { fingerReach } from './ui/reach';
import { keepFieldInView } from './ui/typing';
import { bootScale, syncScale } from './ui/ui-scale';

hideBrowserMenu();
fingerReach();
keepFieldInView();
bootScale();
void Promise.allSettled([startLanguage(), syncScale()]).finally(() => {
  startApp();
  startPageTranslator();
});
