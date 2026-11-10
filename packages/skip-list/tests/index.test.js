import Balloc from "balloc";
import { decode, encode } from "cbor-x";

import {SkipList} from "../src/index"

describe("1. Teste básico", () => {
    test("inicializa SkipList", () => {
        expect(() => new SkipList()).not.toThrow();
    });

    test("Insere um valor", () => {
        const List = new SkipList();
        expect(() => List.insert(5, 33)).not.toThrow();
    });

});
