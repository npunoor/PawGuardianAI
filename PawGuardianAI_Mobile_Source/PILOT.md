# Can a volunteer find the right care record faster?

Use authorized, manually aligned square face crops with one animal per image. Keep them outside the repository. Run cats and dogs separately. Use random IDs. Have two people confirm identities independently, resolve disputes before evaluation, and log excluded cases. Use different days, cameras and backgrounds. Do not split bursts or edits of the same image between groups.

Create a local CSV with this structure. The rows below are a schema example only. Each split needs at least two enrolled individuals and an absent one. Collect substantially more for meaningful conclusions.

    split,role,animal,session,file
    dev,gallery,A,1,A1.jpg
    dev,gallery,B,1,B1.jpg
    dev,known,A,2,A2.jpg
    dev,known,B,2,B2.jpg
    dev,unknown,C,2,C2.jpg
    test,gallery,D,1,D1.jpg
    test,gallery,E,1,E1.jpg
    test,known,D,2,D2.jpg
    test,known,E,2,E2.jpg
    test,unknown,F,2,F2.jpg

Use a path relative to the manifest for each file. Run the following in the project root with Pillow and Node.js installed.

    python evaluate_faces.py /path/to/private/manifest.csv

The evaluator rejects pixel duplicates after resizing, identity overlap across splits, and use of a single session for one animal's gallery and probe. Audit near duplicates manually. It uses the JS descriptor and score code with Pillow resizing. Small differences from canvas sampling can occur. The comparison uses a full pairwise matrix suitable for a small pilot.

Freeze the method before opening the test set. Every method sets an exploratory threshold just above the highest unknown score on development data. Test unknowns are different animals. This threshold is deliberately conservative and may reject all matches. It never changes the deployed UI. Report the known-query count, rank-1 rate, correct acceptances, wrong or tied acceptances and unknown false acceptances with denominators. Rank-3 is omitted for three or fewer enrolled profiles. Compare neural features alone, coat layout alone and the combined result. Report all three even if the combined model loses.

For the volunteer study, alternate which method each person tries first. Use equivalent cases, withhold identity labels and time each search through the final decision. Count wrong links, correct deferrals, unresolved known cases, and missed follow-ups. Publish a table of counts with median time for each workflow. Stop any live use after a wrong care linkage and investigate the cause. Never make an accuracy claim from a single image, a zoom change or repeated training examples.
