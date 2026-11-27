# Hash table and postal-code lookup

The lookup program indexes Canadian postal codes by city. Linear probing resolves collisions, tombstones preserve probe chains after deletion, and resizing rehashes the live entries.

From this directory on a Unix-like system with GCC and Make:

```sh
make
make testing
printf 'Edmonton\nCalgary\n' | ./pcode cities.txt
```

The three test programs cover insertion and deletion, resizing, and updating an existing key. The sample query returns four Edmonton codes followed by two Calgary codes.

[Original source revision](https://github.com/singhg349-wq/hash-table-postal-lookup/tree/8ddc939b6de8ba6bc7bae5ebbecea56eae31cd51) · [MIT license](LICENSE) · [Fundamentals collection](../README.md)
