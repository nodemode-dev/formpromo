// Gallery search bar (lives top-right inside the gallery, below the header
// controls). Fixes: search icon has right padding away from the text; the clear
// (X) button sits fully inside its own button area, vertically centered.
import { el } from '../../lib/dom.ts';
import { uiIcon } from '../icons/index.ts';

export class SearchBar {
  el: HTMLElement;
  private input: HTMLInputElement;
  private wrap: HTMLElement;

  constructor(private onSearch: (q: string) => void, initial = '') {
    const sIco = el('span', { class: 'ui-ic search-ic' });
    sIco.innerHTML = uiIcon('search', 16);
    this.input = el('input', {
      class: 'search', type: 'text', value: initial,
      placeholder: 'Search 36,000+ icons by name, tag, or category…',
      autocomplete: 'off', spellcheck: false,
    }) as HTMLInputElement;
    const clearBtn = el('button', { class: 'search-clear', ariaLabel: 'Clear search' });
    clearBtn.innerHTML = uiIcon('close', 14);

    this.wrap = el('div', { class: `search-wrap${initial ? ' has-value' : ''}` }, [sIco, this.input, clearBtn]);

    this.input.addEventListener('input', () => {
      this.wrap.classList.toggle('has-value', this.input.value.length > 0);
      this.onSearch(this.input.value);
    });
    clearBtn.addEventListener('click', () => {
      this.input.value = '';
      this.wrap.classList.remove('has-value');
      this.onSearch('');
      this.input.focus();
    });

    this.el = this.wrap;
  }

  focus(): void { this.input.focus(); }
  setValue(v: string): void {
    this.input.value = v;
    this.wrap.classList.toggle('has-value', v.length > 0);
  }
}
