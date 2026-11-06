import Balloc from "balloc";
import { decode, encode } from "cbor-x";

import {SkipList} from "../src/index"

describe("1. Construtores", () => {
    test("inicializa SkipList", () => {
       expect(() => new SkipList()).not.toThrow();
    });

});
