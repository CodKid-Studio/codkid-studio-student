import {createHash} from 'crypto';
import fs from 'fs';
import path from 'path';

import React from 'react';
import {mount} from 'enzyme';
import editorMessages from 'scratch-l10n/locales/editor-msgs';

// Everything here is changed in place by apply-brand, which runs on import.
import '../../../src/codkid/brand/apply-brand';
import {AppBar} from '../../../src/codkid/brand/app-bar.jsx';
import {cordyAssetId} from '../../../src/codkid/brand/cordy-asset';
import getStudentLocale from '../../../src/codkid/brand/locale';
import lessonConfig from '../../../src/codkid/lesson/lesson-config';
import {closeLesson, openLesson} from '../../../src/codkid/lesson/lesson-store';
import {clearSession, setSession} from '../../../src/codkid/login/session';
import backdrops from '../../../src/lib/libraries/backdrops.json';
import costumes from '../../../src/lib/libraries/costumes.json';
import sounds from '../../../src/lib/libraries/sounds.json';
import sprites from '../../../src/lib/libraries/sprites.json';

describe('CodKid branding (S-14)', () => {
    test('the Cordy asset id is the MD5 of the art file', () => {
        const file = path.resolve(__dirname, '../../../../../codkid-assets/characters/cordy.svg');
        expect(createHash('md5').update(fs.readFileSync(file))
            .digest('hex')).toBe(cordyAssetId);
    });

    test('the libraries have only our own or neutral assets', () => {
        expect(sprites.map(item => item.name)).toEqual(['Cordy']);
        expect(costumes.map(item => item.name)).toEqual(['Cordy']);
        expect(backdrops.map(item => item.name)).toEqual(['White']);
        expect(sounds.map(item => item.name)).toEqual(['Pop']);
    });

    test('every library asset is built into the storage', async () => {
        const {storage} = lessonConfig();
        storage.setTranslatorFunction(message => message.defaultMessage);
        const {scratchStorage} = storage;
        const ids = [sprites[0].costumes[0], costumes[0], backdrops[0], sounds[0]].map(item => item.assetId);
        ids.forEach(id => expect(scratchStorage.builtinHelper.assets[id]).toBeTruthy());
    });

    test('a new project starts with Cordy', async () => {
        const {storage} = lessonConfig();
        storage.setTranslatorFunction(message => message.defaultMessage);
        const {AssetType, DataFormat} = storage.scratchStorage;
        const asset = await storage.scratchStorage.load(AssetType.Project, '0', DataFormat.JSON);
        const project = JSON.parse(asset.data);
        expect(project.targets.map(target => target.name)).toEqual(['Stage', 'Cordy']);
        expect(project.targets[1].costumes.map(costume => costume.assetId)).toEqual([cordyAssetId]);
    });

    test('no editor text a student can reach says "Scratch"', () => {
        // Bluetooth, telemetry, account and tutorial screens can not be opened by students.
        const unreachable = /^gui\.(connection|telemetryOptIn|menuBar|howtos|loader)\./;
        const found = Object.keys(editorMessages.en)
            .filter(id => !unreachable.test(id) && /scratch/i.test(editorMessages.en[id]));
        expect(found).toEqual([]);
    });

    test('the language does not follow the iPad', () => {
        expect(getStudentLocale('')).toBe('en');
        expect(getStudentLocale('?tenant=tis')).toBe('en');
        expect(getStudentLocale('?locale=ja')).toBe(null);
    });

    test('the bar shows the product, the lesson and the student', () => {
        openLesson({material: {id: 'm1', title: 'Test game', steps: []}, blockVisibility: null, teacherBlocks: null});
        setSession({token: 't', expiresAt: 'x', student: {id: 's1', firstName: 'Mia', displayColor: '#e5527a'}});
        const text = mount(<AppBar />).text();
        expect(text).toContain('CodKid Studio');
        expect(text).toContain('Test game');
        expect(text).toContain('Mia');
        closeLesson();
        clearSession();
    });
});
