import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classLabel, classOf } from '../src/lib/ipcClass.ts';
import { buildCertificate } from '../src/lib/certificate.ts';
import { mesEntryFromBoard } from '../src/lib/boards.ts';
import { INITIAL_RECIPES, SAMPLE_BOARDS } from '../src/mock/pcbData.ts';

test('판정 기준 Class는 모델 레시피 값을 따른다', () => {
  assert.equal(classLabel(classOf(INITIAL_RECIPES, 'ECU-2026-AUTO')), 'Class 3');
  assert.equal(classLabel(classOf(INITIAL_RECIPES, 'IOT-5G-COMM')), 'Class 2');
  // 레시피가 없는 보드(가져온 보드)는 Class 3
  assert.equal(classLabel(classOf(INITIAL_RECIPES, 'NEW-MODEL')), 'Class 3');
});

test('성적서와 MES 이력에 레시피 Class가 실린다', () => {
  const iot = SAMPLE_BOARDS['IOT-5G-COMM'];
  const template: any = { ipcClass: 'Class 3 (High Reliability / Automotive)', criticalDefectLogs: [], solderJointSamples: [] };
  const cert = buildCertificate(iot, template, 1.2, undefined, new Date(0), INITIAL_RECIPES['IOT-5G-COMM']);
  assert.equal(classLabel(cert.ipcClass), 'Class 2');
  // 레시피를 넘기지 않으면 템플릿 값
  assert.equal(classLabel(buildCertificate(iot, template, 1.2).ipcClass), 'Class 3');
  assert.equal(mesEntryFromBoard(iot, 'Class 2')?.ipcClass, 'Class 2');
});
