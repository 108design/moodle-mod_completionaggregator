// This file is part of Moodle - https://moodle.org/
/**
 * File documentation for amd/src/source_order.js.
 *
 * @package   mod_completionaggregator
 * @copyright 2026 Andreas Giesen <andreas@108design.com>
 * @license   108design source-available software license; see LICENSE.md
 */
// This file is part of a 108design source-available software product.
// Copyright (C) 2026 Andreas Giesen <andreas@108design.com>
// Licensed under the Software License in LICENSE.md.

import Autocomplete from 'core/form-autocomplete';
import {init as initAutocompleteGuard} from './autocomplete_guard';

initAutocompleteGuard();
import Notification from 'core/notification';
import {getString} from 'core/str';

const button = (action, label, icon) => {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'btn btn-sm btn-outline-secondary';
    control.dataset.action = action;
    control.title = label;
    control.setAttribute('aria-label', label);
    const glyph = document.createElement('i');
    glyph.className = `fa ${icon}`;
    glyph.setAttribute('aria-hidden', 'true');
    control.append(glyph);
    return control;
};

const orderedList = (root, list, picker, items, persist, empty) => {
    const render = (position, action) => {
        list.replaceChildren();
        if (empty) {
            empty.hidden = items.length > 0;
        }
        items.forEach((item, index) => {
            const row = document.createElement('li');
            row.className = 'list-group-item d-flex gap-3 align-items-center justify-content-between';
            const text = document.createElement('span');
            const product = document.createElement('strong');
            product.textContent = item.label;
            text.className = 'text-break';
            text.append(product);
            const actions = document.createElement('span');
            actions.className = 'btn-group flex-shrink-0';
            actions.setAttribute('role', 'group');
            actions.setAttribute('aria-label', text.textContent);
            const up = button('up', root.dataset.moveUp || '', 'fa-arrow-up');
            const down = button('down', root.dataset.moveDown || '', 'fa-arrow-down');
            const remove = button('remove', root.dataset.remove || '', 'fa-trash');
            up.disabled = index === 0;
            down.disabled = index === items.length - 1;
            up.addEventListener('click', () => {
                [items[index - 1], items[index]] = [items[index], items[index - 1]];
                persist();
                render(index - 1, 'up');
            });
            down.addEventListener('click', () => {
                [items[index], items[index + 1]] = [items[index + 1], items[index]];
                persist();
                render(index + 1, 'down');
            });
            remove.addEventListener('click', () => {
                items.splice(index, 1);
                persist();
                render(Math.min(index, items.length - 1), 'remove');
            });
            actions.append(up, down, remove);
            row.append(text, actions);
            list.append(row);
            if (index === position) {
                const target = actions.querySelector(`[data-action="${action}"]`);
                (target.disabled ? actions.querySelector('button:enabled') : target).focus();
            }
        });
        if (position === -1) {
            picker.focus();
        }
    };
    return render;
};

// Let Moodle own searching and keyboard navigation. The search select is transient:
// only the original field submits values, and only the ordered list owns removal.
const enhance = async(field, root, choices, items, persist, list, empty, container) => {
    const search = document.createElement('div');
    search.className = 'mw-100';
    const picker = document.createElement('select');
    picker.multiple = true;
    picker.id = field.id + '_lookup';
    picker.className = 'form-control';
    search.append(picker);
    container.prepend(search);
    const refresh = () => {
        const used = new Set(items.map(item => item.id));
        picker.replaceChildren(...choices.filter(item => !used.has(item.id)).map(item =>
            new Option(item.label, item.id)));
    };
    refresh();
    const update = () => {
        persist();
        refresh();
    };
    const labels = Array.from(field.labels || []);
    const placeholder = await getString('search', 'moodle');
    await Autocomplete.enhance('#' + picker.id, false, false, placeholder, false, true, '', true);
    const input = search.querySelector('input[data-fieldtype="autocomplete"]');
    if (!input) {
        search.remove();
        return;
    }
    const selection = search.querySelector('.form-autocomplete-selection');
    selection?.classList.add('d-none');
    labels.forEach(label => {
        label.htmlFor = input.id;
    });
    input.setAttribute('aria-label', labels[0]?.textContent.trim() || field.getAttribute('aria-label') || placeholder);
    const render = orderedList(root, list, input, items, update, empty);
    picker.addEventListener('change', () => {
        const item = choices.find(entry => entry.id === picker.value);
        if (!item || items.includes(item)) {
            return;
        }
        if (items.length >= Number(root.dataset.limit)) {
            refresh();
            window.alert(root.dataset.limitMessage);
            return;
        }
        items.push(item);
        update();
        render();
        input.focus();
    });
    field.classList.add('d-none');
    field.hidden = true;
    list.classList.add('mt-2', 'mw-100');
    render();
};

const sourceField = field => {
    if (field.dataset.ready === '1') {
        return;
    }
    field.dataset.ready = '1';
    const choices = Array.from(field.options, option => ({id: option.value, label: option.textContent, option}));
    const items = choices.filter(item => item.option.selected);
    const builder = document.createElement('div');
    builder.className = 'd-inline-flex flex-column align-items-start mw-100';
    const empty = document.createElement('p');
    empty.className = 'form-text text-muted';
    empty.textContent = field.dataset.empty || '';
    const list = document.createElement('ol');
    list.className = 'list-group gap-2 mb-0';
    builder.append(empty, list);
    field.after(builder);
    const persist = () => {
        field.selectedIndex = -1;
        items.forEach(item => {
            field.append(item.option);
            item.option.selected = true;
        });
        field.dispatchEvent(new Event('input', {bubbles: true}));
        field.dispatchEvent(new Event('change', {bubbles: true}));
    };
    enhance(field, field, choices, items, persist, list, empty, builder).catch(Notification.exception);
};

export const init = () => document.querySelectorAll('select[data-source-order="1"]').forEach(sourceField);
