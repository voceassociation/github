import assert from 'node:assert/strict';
import {indexedQuery} from '../voce-search-vocabulary.mjs';
for (const [query,expected] of [['肿瘤学','oncology'],['腫瘍学','oncology'],['종양학','oncology'],['基因组学','genomics'],['ゲノミクス','genomics'],['유전체학','genomics'],['康复机器人','rehabilitation robotics'],['耐量子暗号','post-quantum cryptography'],['양자 컴퓨팅','quantum computing'],['教育講座','education courses'],['agent identity','agent identity'],['人工智能治理','AI governance']]) assert.equal(indexedQuery(query),expected,query);
console.log('12 multilingual regression cases passed');
