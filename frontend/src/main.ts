import { startApp } from './app/app';
import { startLanguage, startPageTranslator } from './ui/i18n';
import { bootScale, syncScale } from './ui/ui-scale';

bootScale();
void Promise.allSettled([startLanguage(), syncScale()]).finally(() => {
  startApp();
  startPageTranslator();
});
