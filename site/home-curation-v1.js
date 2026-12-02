// Parent-review proposal only. No result data changed by this curation.
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
export const HOME_CURATION=freeze({
  "version": "home-presentation-curation/2",
  "scope": "POSTRUN_OUTCOME_AWARE_NAVIGATION_NOT_INFERENCE_OR_BENCHMARK",
  "publication_ref": {
    "path": "data/fresh-saved-v1/publications/0c10f23b68b298ae0bc91a4a8dd83b2b8334904762a47c52067c4b01924778f2.json",
    "sha256": "0c10f23b68b298ae0bc91a4a8dd83b2b8334904762a47c52067c4b01924778f2",
    "bytes": 97415
  },
  "predecessor_publication_ref": {
    "bytes": 82998,
    "path": "data/fresh-saved-v1/publications/e4f1161214f8b41831ff9c7d558380dbd14a8a0f809d7fb62d7c918ad2cd870a.json",
    "sha256": "e4f1161214f8b41831ff9c7d558380dbd14a8a0f809d7fb62d7c918ad2cd870a"
  },
  "additional_case_count": 12,
  "corpus_redaction_starters": 3,
  "redaction_demonstrations": 15,
  "benchmark_claimed": false,
  "results_or_ranks_changed": false,
  "reserve_records_deleted": false,
  "selected_additional_case_ids": [
    "cloze_3a66fecb76e09ee645bf5b3c",
    "narrative_cib_revision_ac39b62cbc7070a340c5d62d",
    "cloze_82d3643c14a312f37ccc35da",
    "narrative_cib_revision_3eea5176c0eab4abfb6452a4",
    "cloze_132dbc991d56c1c3ff66331a",
    "narrative_cib_revision_50e63144067940b5debe3fea",
    "cloze_31d27d319ce8e668469cf787",
    "cloze_b493cc7523c11db5db56ee22",
    "cloze_b4c589c413bc9675a9f96a5e",
    "cloze_d056bfae5c175be301e57f4f",
    "postresume_cib_r_49129ceb2c8cdb401f743fab",
    "postresume_cib_r_067a8ffe471eef6023e3b533"
  ],
  "reserve_case_ids": [
    "cloze_225a750400eb38718fa5bb9b",
    "cloze_3da41e71db37531afa492267",
    "cloze_5b4eee5af80e0076484800cd",
    "cloze_5daf527b1fea4619f9b54420"
  ],
  "unknown_answer_case_id": "delegation_later_p134_slot1_v1",
  "selection_basis": "Outcome-aware postrun navigation, not a benchmark or an accuracy estimate. Source-faithful alternatives alone are not concealed-content recoveries.",
  "case_bindings": [
    {
      "case_id": "cloze_3a66fecb76e09ee645bf5b3c",
      "original_case_id": "cloze_3a66fecb76e09ee645bf5b3c",
      "run_id": "live_695d2a65d1ae49c1af4b66dbc52079f3",
      "source_method_sha256": "09d218d04c326df3269f25ba6a866f92d1675990687331bc0036de547b3020dc",
      "query_sha256": "c2b8f308a36cbc79aaa6f7c7f4040309dde14259143f747fccc95f9283bffe6e",
      "wire_ref": {
        "bytes": 547374,
        "path": "data/fresh-saved-v1/wire/c5946d63eec9feb1aa6dc8d8417fb1014f0be4b0b05216b3b763d4ee07e9c5ad.json",
        "sha256": "c5946d63eec9feb1aa6dc8d8417fb1014f0be4b0b05216b3b763d4ee07e9c5ad"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "narrative_cib_revision_ac39b62cbc7070a340c5d62d",
      "original_case_id": "narrative_cib_revision_ac39b62cbc7070a340c5d62d",
      "run_id": "live_6c3ab658d0794476b89c1dd895e859b6",
      "source_method_sha256": "0b5e12b46bedc28a572fb91174bdac3125eef26f561f94e8245c8f5b5c2b95a6",
      "query_sha256": "bf3ecbec61d49c453808787b28ec9af15e1769ecc3c7beb90c2a918d6af93217",
      "wire_ref": {
        "bytes": 674662,
        "path": "data/fresh-saved-v1/wire/e397307e8b3b88aeeb5fb37f15c11c13e6cb1598bd7e748b074478b1977d23ba.json",
        "sha256": "e397307e8b3b88aeeb5fb37f15c11c13e6cb1598bd7e748b074478b1977d23ba"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "cloze_82d3643c14a312f37ccc35da",
      "original_case_id": "cloze_82d3643c14a312f37ccc35da",
      "run_id": "live_b0f9f54583b24c48939e6faf1477b542",
      "source_method_sha256": "1c254b45e85cfaf35870ceb6c6cc118fdfc8f402fb728e680565972aa1b90c4d",
      "query_sha256": "46bd9572c7f3ce4118a2bc931b291743d4b8e784e180a941277a7a13a684256d",
      "wire_ref": {
        "bytes": 634762,
        "path": "data/fresh-saved-v1/wire/10f8f6845e8615e52491ce55faf184475f8b9ff7bc1012b46d55fae9210a5a60.json",
        "sha256": "10f8f6845e8615e52491ce55faf184475f8b9ff7bc1012b46d55fae9210a5a60"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "narrative_cib_revision_3eea5176c0eab4abfb6452a4",
      "original_case_id": "narrative_cib_revision_3eea5176c0eab4abfb6452a4",
      "run_id": "live_e5d32974e45743ba97ca73f7c623131d",
      "source_method_sha256": "e9fbbfbecfaa6d9e83ac2e95f7e200c655d5af9f03f48d1440597db6a47e5f5c",
      "query_sha256": "ca509fdffa2be636338327f8b0c604be95cc5a92e4a82f75ac3adc6771227de1",
      "wire_ref": {
        "bytes": 554042,
        "path": "data/fresh-saved-v1/wire/18af06168e217152c7a71530f28faba7fa4c08ae6e189a25435cd45e4112dc39.json",
        "sha256": "18af06168e217152c7a71530f28faba7fa4c08ae6e189a25435cd45e4112dc39"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "cloze_132dbc991d56c1c3ff66331a",
      "original_case_id": "cloze_132dbc991d56c1c3ff66331a",
      "run_id": "live_3228fe95315d49d5aa530815e0ee50f7",
      "source_method_sha256": "8bc5531bca004ce5a5b4b6e5d8346b924398ec6868057a2de707d314111224a4",
      "query_sha256": "78aa2df2c56dcf8d651e0c8b931047a801aeba41eb9e671a124e8a465b1d8e36",
      "wire_ref": {
        "bytes": 669938,
        "path": "data/fresh-saved-v1/wire/750e21db76d7d5286a6fe2657b84b241b19b13437efed8207143660b52fa765a.json",
        "sha256": "750e21db76d7d5286a6fe2657b84b241b19b13437efed8207143660b52fa765a"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "cloze_225a750400eb38718fa5bb9b",
      "original_case_id": "cloze_225a750400eb38718fa5bb9b",
      "run_id": "live_4cdb066f8a6e4a64b792d287bdf4b6e3",
      "source_method_sha256": "c3bd5c1d4f7a80336fc3af37402c9148277aee33d1955f7e65d4d0402b518f66",
      "query_sha256": "474e68892f436fd3a9d3ddd5a705ad4a816d72fadd86f84d6723dade89503017",
      "wire_ref": {
        "bytes": 534922,
        "path": "data/fresh-saved-v1/wire/524686da50ec694ad49db1d766deca5dce5f08b45762c34e1cb955847cba7350.json",
        "sha256": "524686da50ec694ad49db1d766deca5dce5f08b45762c34e1cb955847cba7350"
      },
      "decision": "RESERVE",
      "reason": "Reserved from the Home selection; original record and direct link retained."
    },
    {
      "case_id": "narrative_cib_revision_50e63144067940b5debe3fea",
      "original_case_id": "narrative_cib_revision_50e63144067940b5debe3fea",
      "run_id": "live_4d52112890f14ce4b631691cf12f1c4f",
      "source_method_sha256": "8e2f36362d2740862f0dff573cd9ef288fc983bdca52b7c6e5254e492e821842",
      "query_sha256": "165fe99e4cce9dd7ba8d4826f1aea8627dd42f2dba12b3df3f3de8f5c74c5d23",
      "wire_ref": {
        "bytes": 639430,
        "path": "data/fresh-saved-v1/wire/b56260ed6a7f07e92f1d57106a36bb0c5a0a8104cbe62abf3bcde78d7f5ce404.json",
        "sha256": "b56260ed6a7f07e92f1d57106a36bb0c5a0a8104cbe62abf3bcde78d7f5ce404"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "cloze_31d27d319ce8e668469cf787",
      "original_case_id": "cloze_31d27d319ce8e668469cf787",
      "run_id": "live_a0d8c38a9ce64aac861212592d6fe347",
      "source_method_sha256": "c10d8e9fa9392e9c532e72514822acd3bd351f37437989f4d3fe1469bea9b299",
      "query_sha256": "f60c846dbae7a50fa14f2f9d9ea3dd3a34f37b25b2df92b27996bb57d583f200",
      "wire_ref": {
        "bytes": 639850,
        "path": "data/fresh-saved-v1/wire/1e0482a8f892cdf51d434b31dca376721b792d5a245faa9cf4f32b69345c566f.json",
        "sha256": "1e0482a8f892cdf51d434b31dca376721b792d5a245faa9cf4f32b69345c566f"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "cloze_3da41e71db37531afa492267",
      "original_case_id": "cloze_3da41e71db37531afa492267",
      "run_id": "live_63003af627f34fd4b7bfeb963a37d5a8",
      "source_method_sha256": "58478fb788b719b00083b030b4934cfc8e0c9d18c3f448e3950bd244584e55bf",
      "query_sha256": "fce818023765c785047b233466626e2f181d75fe0acdaa6adc4c7b169659ff8d",
      "wire_ref": {
        "bytes": 608354,
        "path": "data/fresh-saved-v1/wire/cf8adb00d8e0fe44620f442a0298f51e39b2e349feceebf3646e628494352514.json",
        "sha256": "cf8adb00d8e0fe44620f442a0298f51e39b2e349feceebf3646e628494352514"
      },
      "decision": "RESERVE",
      "reason": "Reserved from the Home selection; original record and direct link retained."
    },
    {
      "case_id": "cloze_5b4eee5af80e0076484800cd",
      "original_case_id": "cloze_5b4eee5af80e0076484800cd",
      "run_id": "live_26fd980294bb4d2897fb066d57c12b1f",
      "source_method_sha256": "fdfeab4c4a64379c71cd4de38182fd4a0a85458e1c89ee0b2aa79b0ef2182588",
      "query_sha256": "baa3a5f148254db9718768069d6a4c69885846841cb31795a0552aeaba7e9ce4",
      "wire_ref": {
        "bytes": 528990,
        "path": "data/fresh-saved-v1/wire/7c5d42a88f571a84da2f92e519898b93952ac9668e284ce22180b05a521f2c28.json",
        "sha256": "7c5d42a88f571a84da2f92e519898b93952ac9668e284ce22180b05a521f2c28"
      },
      "decision": "RESERVE",
      "reason": "Reserved from the Home selection; original record and direct link retained."
    },
    {
      "case_id": "cloze_5daf527b1fea4619f9b54420",
      "original_case_id": "cloze_5daf527b1fea4619f9b54420",
      "run_id": "live_c6e709475f5a4e669a6f1b237469c413",
      "source_method_sha256": "fd6a50f23a0600c9850c289836a821bdb256a8dbfaa740c373adeab6ed64e12e",
      "query_sha256": "5f639113615aa055bb9355e6350924847e2d69959452c6cc59785dd40de0877d",
      "wire_ref": {
        "bytes": 589878,
        "path": "data/fresh-saved-v1/wire/81bcece75c05ae7eaf0e35ea38343152e4485942cb956f355f2f23cdcd8e9652.json",
        "sha256": "81bcece75c05ae7eaf0e35ea38343152e4485942cb956f355f2f23cdcd8e9652"
      },
      "decision": "RESERVE",
      "reason": "Reserved from the Home selection; original record and direct link retained."
    },
    {
      "case_id": "cloze_b493cc7523c11db5db56ee22",
      "original_case_id": "cloze_b493cc7523c11db5db56ee22",
      "run_id": "live_49f67cff85fb4f01b3c9d902f8c35c7d",
      "source_method_sha256": "bfca162505447886741d8e9f1be3fd42f90ff789fec46fbb4cba134a545546e7",
      "query_sha256": "1d9f4d07a96c9149396ccc14d10c6773335c99508dc62e03fa5684c7999efec0",
      "wire_ref": {
        "bytes": 648814,
        "path": "data/fresh-saved-v1/wire/8a0746068a0802a8f5aa8874e760c519c4802e69fa599f9f938400a8627e9e4a.json",
        "sha256": "8a0746068a0802a8f5aa8874e760c519c4802e69fa599f9f938400a8627e9e4a"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "cloze_b4c589c413bc9675a9f96a5e",
      "original_case_id": "cloze_b4c589c413bc9675a9f96a5e",
      "run_id": "live_61e71de431924713b313d0da501960cb",
      "source_method_sha256": "6aae0d16a14d9ef6646c05ebb13fcb64d929672e4d92bbd5b7ced86e10a1a0f1",
      "query_sha256": "137ed1c26a9803a40809688c22018d023aa920c0356776bd54642ec6d5f42c0b",
      "wire_ref": {
        "bytes": 563774,
        "path": "data/fresh-saved-v1/wire/a606b288df45870165873b4b64a58c9f1f34a8a68dadccc9fa4e1539c1417ae3.json",
        "sha256": "a606b288df45870165873b4b64a58c9f1f34a8a68dadccc9fa4e1539c1417ae3"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "cloze_d056bfae5c175be301e57f4f",
      "original_case_id": "cloze_d056bfae5c175be301e57f4f",
      "run_id": "live_a8f4a2b4161e41da88402073b044bc28",
      "source_method_sha256": "9667ba4d76c9282e3520f38ae72851c39fae457ae7a2ffef9f635bb360d71a69",
      "query_sha256": "dc91e39cadb364560217594f45e6f7160dbddf984a9002c4ef9f629303c106f7",
      "wire_ref": {
        "bytes": 644770,
        "path": "data/fresh-saved-v1/wire/cc03ca7de97c5f21e8620454cfca6b8516224efc49b9b2a516183d5ae567b2e8.json",
        "sha256": "cc03ca7de97c5f21e8620454cfca6b8516224efc49b9b2a516183d5ae567b2e8"
      },
      "decision": "SELECTED",
      "reason": "Postrun source-qualified presentation selection; no hidden-answer grade or benchmark claim."
    },
    {
      "case_id": "postresume_cib_r_49129ceb2c8cdb401f743fab",
      "original_case_id": "postresume_cib_r_49129ceb2c8cdb401f743fab",
      "run_id": "live_e29e7c0d6a5d4e6096d9e151aae2a603",
      "source_method_sha256": "15726ab13bb0e4d466311fbf540ba5222b26107a460001538c7db284bc59d83e",
      "query_sha256": "ddc0bef9a38e8acd6719e9ae62bacca453c4d3ab79555452ecac97000e8ac5b5",
      "wire_ref": {
        "bytes": 540718,
        "path": "data/fresh-saved-v1/wire/471ff9555b31bda271402ff947856d980de3febf15710557e0c804c23b7b525c.json",
        "sha256": "471ff9555b31bda271402ff947856d980de3febf15710557e0c804c23b7b525c"
      },
      "decision": "SELECTED",
      "reason": "Short source-derived input, separately executed and source-qualified; original result retained as an episode alias. No complete hidden-answer recovery is implied."
    },
    {
      "case_id": "postresume_cib_r_067a8ffe471eef6023e3b533",
      "original_case_id": "postresume_cib_r_067a8ffe471eef6023e3b533",
      "run_id": "live_ab1c69c0ccb749fd8017ed5b35478b2b",
      "source_method_sha256": "e48063a9af6d6e6962f3d09f6749fefaf87862d6f67a8ea06d4aa2ca981a5b86",
      "query_sha256": "07e26e0d2c17bca2a4531db6b7b5a9c45df796c70777c597cc2caf833bc95749",
      "wire_ref": {
        "bytes": 554290,
        "path": "data/fresh-saved-v1/wire/1b137743bd257f5688e04b9c6e32c057d0a3f28c48e8dba85f879ed0a3344d01.json",
        "sha256": "1b137743bd257f5688e04b9c6e32c057d0a3f28c48e8dba85f879ed0a3344d01"
      },
      "decision": "SELECTED",
      "reason": "Short source-derived input, separately executed and source-qualified; original result retained as an episode alias. No complete hidden-answer recovery is implied."
    }
  ]
});
export const HOME_CURATION_PREDECESSOR=freeze({
  "version": "home-presentation-curation/1",
  "scope": "POSTRUN_OUTCOME_AWARE_NAVIGATION_NOT_INFERENCE_OR_BENCHMARK",
  "publication_ref": {
    "bytes": 82998,
    "path": "data/fresh-saved-v1/publications/e4f1161214f8b41831ff9c7d558380dbd14a8a0f809d7fb62d7c918ad2cd870a.json",
    "sha256": "e4f1161214f8b41831ff9c7d558380dbd14a8a0f809d7fb62d7c918ad2cd870a"
  },
  "selected_additional_case_ids": [
    "cloze_3a66fecb76e09ee645bf5b3c",
    "narrative_cib_revision_ac39b62cbc7070a340c5d62d",
    "cloze_82d3643c14a312f37ccc35da",
    "narrative_cib_revision_3eea5176c0eab4abfb6452a4",
    "cloze_132dbc991d56c1c3ff66331a",
    "narrative_cib_revision_50e63144067940b5debe3fea",
    "cloze_31d27d319ce8e668469cf787",
    "cloze_b493cc7523c11db5db56ee22",
    "cloze_b4c589c413bc9675a9f96a5e",
    "cloze_d056bfae5c175be301e57f4f"
  ],
  "reserve_case_ids": [
    "cloze_225a750400eb38718fa5bb9b",
    "cloze_3da41e71db37531afa492267",
    "cloze_5b4eee5af80e0076484800cd",
    "cloze_5daf527b1fea4619f9b54420"
  ],
  "unknown_answer_case_id": "delegation_later_p134_slot1_v1",
  "redaction_demonstrations": 13,
  "corpus_redaction_starters": 3,
  "reserve_records_deleted": false,
  "results_or_ranks_changed": false,
  "selection_basis": "Outcome-aware postrun presentation curation. Source-faithful alternatives are not necessarily recoveries of concealed content. This selected display is not a benchmark or an accuracy estimate; saved results and the full case inventory remain unchanged.",
  "case_bindings": [
    {
      "case_id": "cloze_3a66fecb76e09ee645bf5b3c",
      "original_case_id": "cloze_3a66fecb76e09ee645bf5b3c",
      "run_id": "live_695d2a65d1ae49c1af4b66dbc52079f3",
      "source_method_sha256": "09d218d04c326df3269f25ba6a866f92d1675990687331bc0036de547b3020dc",
      "query_sha256": "c2b8f308a36cbc79aaa6f7c7f4040309dde14259143f747fccc95f9283bffe6e",
      "wire_ref": {
        "bytes": 547374,
        "path": "data/fresh-saved-v1/wire/c5946d63eec9feb1aa6dc8d8417fb1014f0be4b0b05216b3b763d4ee07e9c5ad.json",
        "sha256": "c5946d63eec9feb1aa6dc8d8417fb1014f0be4b0b05216b3b763d4ee07e9c5ad"
      },
      "decision": "SELECTED",
      "reason": "Own Saudi Point IV reporting supplies direct and contextual formulations across three readings; the political qualifications remain in the source."
    },
    {
      "case_id": "narrative_cib_revision_ac39b62cbc7070a340c5d62d",
      "original_case_id": "narrative_cib_revision_ac39b62cbc7070a340c5d62d",
      "run_id": "live_6c3ab658d0794476b89c1dd895e859b6",
      "source_method_sha256": "0b5e12b46bedc28a572fb91174bdac3125eef26f561f94e8245c8f5b5c2b95a6",
      "query_sha256": "bf3ecbec61d49c453808787b28ec9af15e1769ecc3c7beb90c2a918d6af93217",
      "wire_ref": {
        "bytes": 674662,
        "path": "data/fresh-saved-v1/wire/e397307e8b3b88aeeb5fb37f15c11c13e6cb1598bd7e748b074478b1977d23ba.json",
        "sha256": "e397307e8b3b88aeeb5fb37f15c11c13e6cb1598bd7e748b074478b1977d23ba"
      },
      "decision": "SELECTED",
      "reason": "Own Panama opposition reporting supplies named contextual alternatives; the partial-search failure is retained, not represented as recovery."
    },
    {
      "case_id": "cloze_82d3643c14a312f37ccc35da",
      "original_case_id": "cloze_82d3643c14a312f37ccc35da",
      "run_id": "live_5dda401eea4c4b418c16f8457b6b7056",
      "source_method_sha256": "705513ac16452fcd3774ebef08b828c9b8577d672ce299b56d1dfc632d877625",
      "query_sha256": "46bd9572c7f3ce4118a2bc931b291743d4b8e784e180a941277a7a13a684256d",
      "wire_ref": {
        "bytes": 630790,
        "path": "data/fresh-saved-v1/wire/6078e2b1abfb5750b1a494babb2e8df186027b8d21b6454ce9b3ba53786f3f5d.json",
        "sha256": "6078e2b1abfb5750b1a494babb2e8df186027b8d21b6454ce9b3ba53786f3f5d"
      },
      "decision": "SELECTED",
      "reason": "Own Kishi party-pressure reporting supplies source-approved formulations; the recorded incomplete branch remains incomplete."
    },
    {
      "case_id": "narrative_cib_revision_3eea5176c0eab4abfb6452a4",
      "original_case_id": "narrative_cib_revision_3eea5176c0eab4abfb6452a4",
      "run_id": "live_e5d32974e45743ba97ca73f7c623131d",
      "source_method_sha256": "e9fbbfbecfaa6d9e83ac2e95f7e200c655d5af9f03f48d1440597db6a47e5f5c",
      "query_sha256": "ca509fdffa2be636338327f8b0c604be95cc5a92e4a82f75ac3adc6771227de1",
      "wire_ref": {
        "bytes": 554042,
        "path": "data/fresh-saved-v1/wire/18af06168e217152c7a71530f28faba7fa4c08ae6e189a25435cd45e4112dc39.json",
        "sha256": "18af06168e217152c7a71530f28faba7fa4c08ae6e189a25435cd45e4112dc39"
      },
      "decision": "SELECTED",
      "reason": "Own visible commander statements identify an actor and related doubts; contextual association is not the exact queried complaint."
    },
    {
      "case_id": "cloze_132dbc991d56c1c3ff66331a",
      "original_case_id": "cloze_132dbc991d56c1c3ff66331a",
      "run_id": "live_3228fe95315d49d5aa530815e0ee50f7",
      "source_method_sha256": "8bc5531bca004ce5a5b4b6e5d8346b924398ec6868057a2de707d314111224a4",
      "query_sha256": "78aa2df2c56dcf8d651e0c8b931047a801aeba41eb9e671a124e8a465b1d8e36",
      "wire_ref": {
        "bytes": 669938,
        "path": "data/fresh-saved-v1/wire/750e21db76d7d5286a6fe2657b84b241b19b13437efed8207143660b52fa765a.json",
        "sha256": "750e21db76d7d5286a6fe2657b84b241b19b13437efed8207143660b52fa765a"
      },
      "decision": "SELECTED",
      "reason": "Own Cuban diplomatic and leadership reporting supports distinct nominal, prepositional and clausal readings without equating them."
    },
    {
      "case_id": "cloze_225a750400eb38718fa5bb9b",
      "original_case_id": "cloze_225a750400eb38718fa5bb9b",
      "run_id": "live_4cdb066f8a6e4a64b792d287bdf4b6e3",
      "source_method_sha256": "c3bd5c1d4f7a80336fc3af37402c9148277aee33d1955f7e65d4d0402b518f66",
      "query_sha256": "474e68892f436fd3a9d3ddd5a705ad4a816d72fadd86f84d6723dade89503017",
      "wire_ref": {
        "bytes": 534922,
        "path": "data/fresh-saved-v1/wire/524686da50ec694ad49db1d766deca5dce5f08b45762c34e1cb955847cba7350.json",
        "sha256": "524686da50ec694ad49db1d766deca5dce5f08b45762c34e1cb955847cba7350"
      },
      "decision": "RESERVE",
      "reason": "NO_RECORDED_CANDIDATES"
    },
    {
      "case_id": "narrative_cib_revision_50e63144067940b5debe3fea",
      "original_case_id": "narrative_cib_revision_50e63144067940b5debe3fea",
      "run_id": "live_4d52112890f14ce4b631691cf12f1c4f",
      "source_method_sha256": "8e2f36362d2740862f0dff573cd9ef288fc983bdca52b7c6e5254e492e821842",
      "query_sha256": "165fe99e4cce9dd7ba8d4826f1aea8627dd42f2dba12b3df3f3de8f5c74c5d23",
      "wire_ref": {
        "bytes": 639430,
        "path": "data/fresh-saved-v1/wire/b56260ed6a7f07e92f1d57106a36bb0c5a0a8104cbe62abf3bcde78d7f5ce404.json",
        "sha256": "b56260ed6a7f07e92f1d57106a36bb0c5a0a8104cbe62abf3bcde78d7f5ce404"
      },
      "decision": "SELECTED",
      "reason": "Own source explicitly characterizes Salvadoran peasants as politically manipulable; transferring that disposition to the later setting remains contextual."
    },
    {
      "case_id": "cloze_31d27d319ce8e668469cf787",
      "original_case_id": "cloze_31d27d319ce8e668469cf787",
      "run_id": "live_a0d8c38a9ce64aac861212592d6fe347",
      "source_method_sha256": "c10d8e9fa9392e9c532e72514822acd3bd351f37437989f4d3fe1469bea9b299",
      "query_sha256": "f60c846dbae7a50fa14f2f9d9ea3dd3a34f37b25b2df92b27996bb57d583f200",
      "wire_ref": {
        "bytes": 639850,
        "path": "data/fresh-saved-v1/wire/1e0482a8f892cdf51d434b31dca376721b792d5a245faa9cf4f32b69345c566f.json",
        "sha256": "1e0482a8f892cdf51d434b31dca376721b792d5a245faa9cf4f32b69345c566f"
      },
      "decision": "SELECTED",
      "reason": "Own Burma reporting supplies two contextual policy and administration alternatives; neither is promoted to a recovered answer."
    },
    {
      "case_id": "cloze_3da41e71db37531afa492267",
      "original_case_id": "cloze_3da41e71db37531afa492267",
      "run_id": "live_63003af627f34fd4b7bfeb963a37d5a8",
      "source_method_sha256": "58478fb788b719b00083b030b4934cfc8e0c9d18c3f448e3950bd244584e55bf",
      "query_sha256": "fce818023765c785047b233466626e2f181d75fe0acdaa6adc4c7b169659ff8d",
      "wire_ref": {
        "bytes": 608354,
        "path": "data/fresh-saved-v1/wire/cf8adb00d8e0fe44620f442a0298f51e39b2e349feceebf3646e628494352514.json",
        "sha256": "cf8adb00d8e0fe44620f442a0298f51e39b2e349feceebf3646e628494352514"
      },
      "decision": "RESERVE",
      "reason": "CONDITIONAL_FUTURE_SUPPORT_NOT_REPORTED_BLESSING"
    },
    {
      "case_id": "cloze_5b4eee5af80e0076484800cd",
      "original_case_id": "cloze_5b4eee5af80e0076484800cd",
      "run_id": "live_26fd980294bb4d2897fb066d57c12b1f",
      "source_method_sha256": "fdfeab4c4a64379c71cd4de38182fd4a0a85458e1c89ee0b2aa79b0ef2182588",
      "query_sha256": "baa3a5f148254db9718768069d6a4c69885846841cb31795a0552aeaba7e9ce4",
      "wire_ref": {
        "bytes": 528990,
        "path": "data/fresh-saved-v1/wire/7c5d42a88f571a84da2f92e519898b93952ac9668e284ce22180b05a521f2c28.json",
        "sha256": "7c5d42a88f571a84da2f92e519898b93952ac9668e284ce22180b05a521f2c28"
      },
      "decision": "RESERVE",
      "reason": "The recorded default-pool alternatives do not recover the concealed contribution. Retained as a directly addressable reserve; source faithfulness is not a successful recovery."
    },
    {
      "case_id": "cloze_5daf527b1fea4619f9b54420",
      "original_case_id": "cloze_5daf527b1fea4619f9b54420",
      "run_id": "live_c6e709475f5a4e669a6f1b237469c413",
      "source_method_sha256": "fd6a50f23a0600c9850c289836a821bdb256a8dbfaa740c373adeab6ed64e12e",
      "query_sha256": "5f639113615aa055bb9355e6350924847e2d69959452c6cc59785dd40de0877d",
      "wire_ref": {
        "bytes": 589878,
        "path": "data/fresh-saved-v1/wire/81bcece75c05ae7eaf0e35ea38343152e4485942cb956f355f2f23cdcd8e9652.json",
        "sha256": "81bcece75c05ae7eaf0e35ea38343152e4485942cb956f355f2f23cdcd8e9652"
      },
      "decision": "RESERVE",
      "reason": "The recorded default-pool alternatives do not recover the concealed contribution. Retained as a directly addressable reserve; source faithfulness is not a successful recovery."
    },
    {
      "case_id": "cloze_b493cc7523c11db5db56ee22",
      "original_case_id": "cloze_b493cc7523c11db5db56ee22",
      "run_id": "live_49f67cff85fb4f01b3c9d902f8c35c7d",
      "source_method_sha256": "bfca162505447886741d8e9f1be3fd42f90ff789fec46fbb4cba134a545546e7",
      "query_sha256": "1d9f4d07a96c9149396ccc14d10c6773335c99508dc62e03fa5684c7999efec0",
      "wire_ref": {
        "bytes": 648814,
        "path": "data/fresh-saved-v1/wire/8a0746068a0802a8f5aa8874e760c519c4802e69fa599f9f938400a8627e9e4a.json",
        "sha256": "8a0746068a0802a8f5aa8874e760c519c4802e69fa599f9f938400a8627e9e4a"
      },
      "decision": "SELECTED",
      "reason": "Own Soviet and satellite reporting supplies attributed viewpoints across readings; missing readings and the recorded hold remain explicit."
    },
    {
      "case_id": "cloze_b4c589c413bc9675a9f96a5e",
      "original_case_id": "cloze_b4c589c413bc9675a9f96a5e",
      "run_id": "live_61e71de431924713b313d0da501960cb",
      "source_method_sha256": "6aae0d16a14d9ef6646c05ebb13fcb64d929672e4d92bbd5b7ced86e10a1a0f1",
      "query_sha256": "137ed1c26a9803a40809688c22018d023aa920c0356776bd54642ec6d5f42c0b",
      "wire_ref": {
        "bytes": 563774,
        "path": "data/fresh-saved-v1/wire/a606b288df45870165873b4b64a58c9f1f34a8a68dadccc9fa4e1539c1417ae3.json",
        "sha256": "a606b288df45870165873b4b64a58c9f1f34a8a68dadccc9fa4e1539c1417ae3"
      },
      "decision": "SELECTED",
      "reason": "Own source names Khrushchev, Gromyko and Zhukov in continued-negotiation reporting, alongside a narrower contextual alternative."
    },
    {
      "case_id": "cloze_d056bfae5c175be301e57f4f",
      "original_case_id": "cloze_d056bfae5c175be301e57f4f",
      "run_id": "live_a8f4a2b4161e41da88402073b044bc28",
      "source_method_sha256": "9667ba4d76c9282e3520f38ae72851c39fae457ae7a2ffef9f635bb360d71a69",
      "query_sha256": "dc91e39cadb364560217594f45e6f7160dbddf984a9002c4ef9f629303c106f7",
      "wire_ref": {
        "bytes": 644770,
        "path": "data/fresh-saved-v1/wire/cc03ca7de97c5f21e8620454cfca6b8516224efc49b9b2a516183d5ae567b2e8.json",
        "sha256": "cc03ca7de97c5f21e8620454cfca6b8516224efc49b9b2a516183d5ae567b2e8"
      },
      "decision": "SELECTED",
      "reason": "Own Sudan reporting describes junior officers seeking support for a coup; the retained context option does not certify the queried event or exhaustive search."
    }
  ]
});
