import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateDraftScore} from '../worker/bonus-championship-draft.js';
const zero={reflection:0,creativity:0,consistency:0,yearReview:0};
test('zero completed weeks and judging scores give zero',()=>assert.equal(calculateDraftScore([],zero).total,0));
test('52 unique verified weeks and maximum rubric give 1000',()=>assert.equal(calculateDraftScore(Array.from({length:52},(_,i)=>i+1),{reflection:200,creativity:150,consistency:80,yearReview:50}).total,1000));
test('each verified date contributes ten points',()=>assert.equal(calculateDraftScore([1,2,3],zero).total,30));
test('duplicate, invalid or fractional week rejected',()=>{for(const weeks of [[1,1],[0],[53],[1.5],['1']])assert.throws(()=>calculateDraftScore(weeks,zero));});
test('negative, over-limit or missing judging score rejected',()=>{for(const scores of [{...zero,reflection:-1},{...zero,creativity:151},{...zero,consistency:1.5},{reflection:0}, {...zero,extra:2}])assert.throws(()=>calculateDraftScore([],scores));});
