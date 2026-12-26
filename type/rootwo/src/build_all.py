"""Build every font: python3 build_all.py <output folder>"""
import os
import sys
from multiprocessing import Pool, Process

import build
import variable
from styles import STYLES


def one(i):
    build.build(STYLES[i], sys.argv[1])
    return STYLES[i].ps


if __name__ == '__main__':
    order = sorted(range(len(STYLES)), key=lambda i: STYLES[i].effect is None)      # slow ones first
    os.makedirs(sys.argv[1] + '/ttf', exist_ok=True)
    os.makedirs(sys.argv[1] + '/woff2', exist_ok=True)
    both = Process(target=variable.build, args=(sys.argv[1],))
    both.start()
    with Pool(max(1, os.cpu_count() - 1)) as pool:
        for name in pool.imap_unordered(one, order):
            print('built', name)
    both.join()
    print('built Rootwo-Variable' if both.exitcode == 0 else 'Rootwo-Variable FAILED')
