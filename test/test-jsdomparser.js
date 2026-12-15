/* eslint-env node, mocha */

var chai = require("chai");
chai.config.includeStack = true;
var expect = chai.expect;

var JSDOMParser = require("../JSDOMParser");

var BASETESTCASE =
  '<html><body><p>Some text and <a class="someclass" href="#">a link</a></p>' +
  '<div id="foo">With a <script>With &lt; fancy " characters in it because' +
  '</script> that is fun.<span>And another node to make it harder</span></div><form><input type="text"/><input type="number"/>Here\'s a form</form></body></html>';

var baseDoc = new JSDOMParser().parse(BASETESTCASE, "http://fakehost/");

describe("Test JSDOM functionality", function () {
  function nodeExpect(actual, expected) {
    try {
      expect(actual).eql(expected);
    } catch (ex) {
      throw ex.message;
    }
  }
  it("should work for basic operations using the parent child hierarchy and innerHTML", function () {
    expect(baseDoc.childNodes.length).eql(1);
    expect(baseDoc.getElementsByTagName("*").length).eql(10);
    var foo = baseDoc.getElementById("foo");
    expect(foo.parentNode.localName).eql("body");
    nodeExpect(baseDoc.body, foo.parentNode);
    nodeExpect(baseDoc.body.parentNode, baseDoc.documentElement);
    expect(baseDoc.body.childNodes.length).eql(3);

    var generatedHTML = baseDoc.getElementsByTagName("p")[0].innerHTML;
    expect(generatedHTML).eql(
      'Some text and <a class="someclass" href="#">a link</a>'
    );
    var scriptNode = baseDoc.getElementsByTagName("script")[0];
    generatedHTML = scriptNode.innerHTML;
    expect(generatedHTML).eql('With &lt; fancy " characters in it because');
    expect(scriptNode.textContent).eql(
      'With < fancy " characters in it because'
    );
  });

  it("should have basic URI information", function () {
    expect(baseDoc.documentURI, "http://fakehost/");
    expect(baseDoc.baseURI, "http://fakehost/");
  });

  it("should deal with script tags", function () {
    // Check our script parsing worked:
    var scripts = baseDoc.getElementsByTagName("script");
    expect(scripts.length).eql(1);
    expect(scripts[0].textContent).eql(
      'With < fancy " characters in it because'
    );
  });

  it("should have working sibling/first+lastChild properties", function () {
    var foo = baseDoc.getElementById("foo");

    nodeExpect(foo.previousSibling.nextSibling, foo);
    nodeExpect(foo.nextSibling.previousSibling, foo);
    nodeExpect(foo.nextSibling, foo.nextElementSibling);
    nodeExpect(foo.previousSibling, foo.previousElementSibling);

    var beforeFoo = foo.previousSibling;
    var afterFoo = foo.nextSibling;

    nodeExpect(baseDoc.body.lastChild, afterFoo);
    nodeExpect(baseDoc.body.firstChild, beforeFoo);
  });

  it("should have working removeChild and appendChild functionality", function () {
    var foo = baseDoc.getElementById("foo");
    var beforeFoo = foo.previousSibling;
    var afterFoo = foo.nextSibling;

    // eslint-disable-next-line mozilla/avoid-removeChild
    var removedFoo = foo.parentNode.removeChild(foo);
    nodeExpect(foo, removedFoo);
    nodeExpect(foo.parentNode, null);
    nodeExpect(foo.previousSibling, null);
    nodeExpect(foo.nextSibling, null);
    nodeExpect(foo.previousElementSibling, null);
    nodeExpect(foo.nextElementSibling, null);

    expect(beforeFoo.localName).eql("p");
    nodeExpect(beforeFoo.nextSibling, afterFoo);
    nodeExpect(afterFoo.previousSibling, beforeFoo);
    nodeExpect(beforeFoo.nextElementSibling, afterFoo);
    nodeExpect(afterFoo.previousElementSibling, beforeFoo);

    expect(baseDoc.body.childNodes.length).eql(2);

    baseDoc.body.appendChild(foo);

    expect(baseDoc.body.childNodes.length).eql(3);
    nodeExpect(afterFoo.nextSibling, foo);
    nodeExpect(foo.previousSibling, afterFoo);
    nodeExpect(afterFoo.nextElementSibling, foo);
    nodeExpect(foo.previousElementSibling, afterFoo);

    // This should reorder back to sanity:
    baseDoc.body.appendChild(afterFoo);
    nodeExpect(foo.previousSibling, beforeFoo);
    nodeExpect(foo.nextSibling, afterFoo);
    nodeExpect(foo.previousElementSibling, beforeFoo);
    nodeExpect(foo.nextElementSibling, afterFoo);

    nodeExpect(foo.previousSibling.nextSibling, foo);
    nodeExpect(foo.nextSibling.previousSibling, foo);
    nodeExpect(foo.nextSibling, foo.nextElementSibling);
    nodeExpect(foo.previousSibling, foo.previousElementSibling);
  });

  it("should handle attributes", function () {
    var link = baseDoc.getElementsByTagName("a")[0];
    expect(link.getAttribute("href")).eql("#");
    expect(link.getAttribute("class")).eql(link.className);
    var foo = baseDoc.getElementById("foo");
    expect(foo.id).eql(foo.getAttribute("id"));
  });

  it("should have a working replaceChild", function () {
    var parent = baseDoc.getElementsByTagName("div")[0];
    var p = baseDoc.createElement("p");
    p.setAttribute("id", "my-replaced-kid");
    var childCount = parent.childNodes.length;
    var childElCount = parent.children.length;
    for (var i = 0; i < parent.childNodes.length; i++) {
      var replacedNode = parent.childNodes[i];
      var replacedAnElement =
        replacedNode.nodeType === replacedNode.ELEMENT_NODE;
      var oldNext = replacedNode.nextSibling;
      var oldNextEl = replacedNode.nextElementSibling;
      var oldPrev = replacedNode.previousSibling;
      var oldPrevEl = replacedNode.previousElementSibling;

      parent.replaceChild(p, replacedNode);

      // Check siblings and parents on both nodes were set:
      nodeExpect(p.nextSibling, oldNext);
      nodeExpect(p.previousSibling, oldPrev);
      nodeExpect(p.parentNode, parent);

      nodeExpect(replacedNode.parentNode, null);
      nodeExpect(replacedNode.nextSibling, null);
      nodeExpect(replacedNode.previousSibling, null);
      // if the old node was an element, element siblings should now be null
      if (replacedAnElement) {
        nodeExpect(replacedNode.nextElementSibling, null);
        nodeExpect(replacedNode.previousElementSibling, null);
      }

      // Check the siblings were updated
      if (oldNext) {
        nodeExpect(oldNext.previousSibling, p);
      }
      if (oldPrev) {
        nodeExpect(oldPrev.nextSibling, p);
      }

      // check the array was updated
      nodeExpect(parent.childNodes[i], p);

      // Now check element properties/lists:
      var kidElementIndex = parent.children.indexOf(p);
      // should be in the list:
      expect(kidElementIndex).not.eql(-1);

      if (kidElementIndex > 0) {
        nodeExpect(
          parent.children[kidElementIndex - 1],
          p.previousElementSibling
        );
        nodeExpect(p.previousElementSibling.nextElementSibling, p);
      } else {
        nodeExpect(p.previousElementSibling, null);
      }
      if (kidElementIndex < parent.children.length - 1) {
        nodeExpect(parent.children[kidElementIndex + 1], p.nextElementSibling);
        nodeExpect(p.nextElementSibling.previousElementSibling, p);
      } else {
        nodeExpect(p.nextElementSibling, null);
      }

      if (replacedAnElement) {
        nodeExpect(oldNextEl, p.nextElementSibling);
        nodeExpect(oldPrevEl, p.previousElementSibling);
      }

      expect(parent.childNodes.length).eql(childCount);
      expect(parent.children.length).eql(
        replacedAnElement ? childElCount : childElCount + 1
      );

      parent.replaceChild(replacedNode, p);

      nodeExpect(oldNext, replacedNode.nextSibling);
      nodeExpect(oldNextEl, replacedNode.nextElementSibling);
      nodeExpect(oldPrev, replacedNode.previousSibling);
      nodeExpect(oldPrevEl, replacedNode.previousElementSibling);
      if (replacedNode.nextSibling) {
        nodeExpect(replacedNode.nextSibling.previousSibling, replacedNode);
      }
      if (replacedNode.previousSibling) {
        nodeExpect(replacedNode.previousSibling.nextSibling, replacedNode);
      }
      if (replacedAnElement) {
        if (replacedNode.previousElementSibling) {
          nodeExpect(
            replacedNode.previousElementSibling.nextElementSibling,
            replacedNode
          );
        }
        if (replacedNode.nextElementSibling) {
          nodeExpect(
            replacedNode.nextElementSibling.previousElementSibling,
            replacedNode
          );
        }
      }
    }
  });

  it("should have a working insertBefore", function () {
    var doc = new JSDOMParser().parse(BASETESTCASE);
    var body = doc.body;
    var foo = doc.getElementById("foo");
    var p = doc.getElementsByTagName("p")[0];
    var form = doc.getElementsByTagName("form")[0];

    // Insert in the middle
    var newEl = doc.createElement("hr");
    body.insertBefore(newEl, foo);
    nodeExpect(p.nextSibling, newEl);
    nodeExpect(newEl.nextSibling, foo);
    nodeExpect(foo.previousSibling, newEl);
    nodeExpect(newEl.previousSibling, p);
    nodeExpect(p.nextElementSibling, newEl);
    nodeExpect(newEl.nextElementSibling, foo);
    nodeExpect(foo.previousElementSibling, newEl);
    nodeExpect(newEl.previousElementSibling, p);
    expect(body.childNodes.length).eql(4);
    expect(body.children.length).eql(4);

    // Insert at the end (ref = null)
    var newEl2 = doc.createElement("hr");
    body.insertBefore(newEl2, null);
    nodeExpect(body.lastChild, newEl2);
    nodeExpect(form.nextSibling, newEl2);
    nodeExpect(newEl2.previousSibling, form);
    expect(body.childNodes.length).eql(5);
    expect(body.children.length).eql(5);

    // Insert at the beginning
    var newEl3 = doc.createElement("hr");
    body.insertBefore(newEl3, p);
    nodeExpect(body.firstChild, newEl3);
    nodeExpect(newEl3.nextSibling, p);
    nodeExpect(p.previousSibling, newEl3);
    expect(body.childNodes.length).eql(6);
    expect(body.children.length).eql(6);
  });

  it("should correctly handle mixed element/text siblings on insertBefore", function () {
    // Insert between a text node and an element node
    var html1 = "<div><p>A</p>Some Text<span>B</span></div>";
    var doc1 = new JSDOMParser().parse(html1);
    var div1 = doc1.getElementsByTagName("div")[0];
    var pA1 = doc1.getElementsByTagName("p")[0];
    var textNode1 = div1.childNodes[1];
    var spanB1 = doc1.getElementsByTagName("span")[0];
    var newEl1 = doc1.createElement("hr");
    div1.insertBefore(newEl1, spanB1);
    nodeExpect(newEl1.previousSibling, textNode1);
    nodeExpect(newEl1.previousElementSibling, pA1);
    nodeExpect(newEl1.nextSibling, spanB1);
    nodeExpect(newEl1.nextElementSibling, spanB1);
    nodeExpect(pA1.nextElementSibling, newEl1);
    nodeExpect(spanB1.previousElementSibling, newEl1);

    // Insert between an element node and a text node
    var html2 = "<div><p>A</p><span>B</span>Some Text</div>";
    var doc2 = new JSDOMParser().parse(html2);
    var div2 = doc2.getElementsByTagName("div")[0];
    var pA2 = doc2.getElementsByTagName("p")[0];
    var spanB2 = doc2.getElementsByTagName("span")[0];
    var textNode2 = div2.childNodes[2];
    var newEl2 = doc2.createElement("hr");
    div2.insertBefore(newEl2, textNode2);
    nodeExpect(newEl2.previousSibling, spanB2);
    nodeExpect(newEl2.previousElementSibling, spanB2);
    nodeExpect(newEl2.nextSibling, textNode2);
    expect(newEl2.nextElementSibling).to.be.null;
    nodeExpect(pA2.nextElementSibling, spanB2);
    nodeExpect(spanB2.nextElementSibling, newEl2);
  });

  it("should throw an error when inserting before a non-child", function () {
    var doc = new JSDOMParser().parse("<div><p>A</p></div>");
    var div = doc.getElementsByTagName("div")[0];
    var p = doc.createElement("p");
    var unconnected = doc.createElement("span");

    expect(function () {
      div.insertBefore(p, unconnected);
    }).to.Throw("insertBefore: reference node not found");
  });

  it("should have a working createDocumentFragment", function () {
    var doc = new JSDOMParser().parse(BASETESTCASE);
    var body = doc.body;
    var fragment = doc.createDocumentFragment();
    expect(fragment.nodeType).eql(fragment.DOCUMENT_FRAGMENT_NODE);
    expect(fragment.nodeName).eql("#document-fragment");

    var p = doc.getElementsByTagName("p")[0];
    var foo = doc.getElementById("foo");

    fragment.appendChild(p);
    fragment.appendChild(foo);

    expect(p.parentNode).eql(fragment);
    expect(foo.parentNode).eql(fragment);
    expect(fragment.childNodes.length).eql(2);
    expect(fragment.children.length).eql(2);
    expect(body.childNodes.length).eql(1); // only form is left

    body.appendChild(fragment);
    expect(body.childNodes.length).eql(3);
    expect(p.parentNode).eql(body);
    expect(foo.parentNode).eql(body);
    expect(fragment.childNodes.length).eql(0);
  });

  it("should handle moving an existing child with insertBefore", function () {
    var doc = new JSDOMParser().parse("<div><p>A</p><p>B</p><p>C</p></div>");
    var div = doc.getElementsByTagName("div")[0];
    var pA = div.children[0];
    var pB = div.children[1];
    var pC = div.children[2];

    // Move C before B
    div.insertBefore(pC, pB);

    // Check final state
    expect(div.children.length).eql(3);
    nodeExpect(div.children[0], pA);
    nodeExpect(div.children[1], pC);
    nodeExpect(div.children[2], pB);

    // Check pointers on A
    nodeExpect(pA.previousSibling, null);
    nodeExpect(pA.nextSibling, pC);

    // Check pointers on C
    nodeExpect(pC.previousSibling, pA);
    nodeExpect(pC.nextSibling, pB);

    // Check pointers on B
    nodeExpect(pB.previousSibling, pC);
    nodeExpect(pB.nextSibling, null);
  });

  it("should handle inserting a node before itself as a no-op", function () {
    var doc = new JSDOMParser().parse("<div><p>A</p><p>B</p></div>");
    var div = doc.getElementsByTagName("div")[0];
    var pA = div.children[0];
    var pB = div.children[1];

    // Try to insert B before B.
    div.insertBefore(pB, pB);

    // Check that the DOM remains unchanged.
    expect(div.children.length).eql(2);
    nodeExpect(div.children[0], pA);
    nodeExpect(div.children[1], pB);
    nodeExpect(pA.nextSibling, pB);
    nodeExpect(pB.previousSibling, pA);
  });

  it("should handle replacing a node with itself as a no-op", function () {
    var doc = new JSDOMParser().parse("<div><p>A</p><p>B</p></div>");
    var div = doc.getElementsByTagName("div")[0];
    var pA = div.children[0];
    var pB = div.children[1];

    // Try to replace B with B.
    div.replaceChild(pB, pB);

    // Check that the DOM remains unchanged.
    expect(div.children.length).eql(2);
    nodeExpect(div.children[0], pA);
    nodeExpect(div.children[1], pB);
    nodeExpect(pA.nextSibling, pB);
    nodeExpect(pB.previousSibling, pA);
  });

  it("should correctly handle sibling pointers on remove()", function () {
    var doc = new JSDOMParser().parse("<div><p>A</p>Some text<p>B</p></div>");
    var div = doc.getElementsByTagName("div")[0];
    var pA = div.children[0];
    var textNode = div.childNodes[1];
    var pB = div.children[1];

    // Check initial state
    nodeExpect(pA.nextElementSibling, pB);
    nodeExpect(pB.previousElementSibling, pA);
    expect(textNode.nextElementSibling).eql(undefined);

    // Remove the text node
    textNode.remove();

    // Check element sibling pointers are updated
    nodeExpect(pA.nextElementSibling, pB);
    nodeExpect(pB.previousElementSibling, pA);

    // Check the removed node's properties
    nodeExpect(textNode.parentNode, null);
    nodeExpect(textNode.nextSibling, null);
    nodeExpect(textNode.previousSibling, null);
    expect(textNode.nextElementSibling).eql(undefined);
  });
});

describe("Test HTML escaping", function () {
  var baseStr =
    "<p>Hello, everyone &amp; all their friends, &lt;this&gt; is a &quot; test with &apos; quotes.</p>";
  var doc = new JSDOMParser().parse(baseStr);
  var p = doc.getElementsByTagName("p")[0];
  var txtNode = p.firstChild;
  it("should handle encoding HTML correctly", function () {
    // This /should/ just be cached straight from reading it:
    expect("<p>" + p.innerHTML + "</p>").eql(baseStr);
    expect("<p>" + txtNode.innerHTML + "</p>").eql(baseStr);
  });

  it("should have decoded correctly", function () {
    expect(p.textContent).eql(
      "Hello, everyone & all their friends, <this> is a \" test with ' quotes."
    );
    expect(txtNode.textContent).eql(
      "Hello, everyone & all their friends, <this> is a \" test with ' quotes."
    );
  });

  it("should handle updates via textContent correctly", function () {
    // Because the initial tests might be based on cached innerHTML values,
    // let's manipulate via textContent in order to test that it alters
    // the innerHTML correctly.
    txtNode.textContent = txtNode.textContent + " ";
    txtNode.textContent = txtNode.textContent.trim();
    var expectedHTML = baseStr.replace("&quot;", '"').replace("&apos;", "'");
    expect("<p>" + txtNode.innerHTML + "</p>").eql(expectedHTML);
    expect("<p>" + p.innerHTML + "</p>").eql(expectedHTML);
  });

  it("should handle decimal and hex escape sequences", function () {
    var parsedDoc = new JSDOMParser().parse("<p>&#32;&#x20;</p>");
    expect(parsedDoc.getElementsByTagName("p")[0].textContent).eql("  ");
  });
});

describe("Script parsing", function () {
  it("should strip ?-based comments within script tags", function () {
    var html = '<script><?Silly test <img src="test"></script>';
    var doc = new JSDOMParser().parse(html);
    expect(doc.firstChild.tagName).eql("SCRIPT");
    expect(doc.firstChild.textContent).eql("");
    expect(doc.firstChild.children.length).eql(0);
    expect(doc.firstChild.childNodes.length).eql(0);
  });

  it("should strip !-based comments within script tags", function () {
    var html =
      '<script><!--Silly test > <script src="foo.js"></script>--></script>';
    var doc = new JSDOMParser().parse(html);
    expect(doc.firstChild.tagName).eql("SCRIPT");
    expect(doc.firstChild.textContent).eql("");
    expect(doc.firstChild.children.length).eql(0);
    expect(doc.firstChild.childNodes.length).eql(0);
  });

  it("should strip any other nodes within script tags", function () {
    var html = "<script>&lt;div>Hello, I'm not really in a &lt;/div></script>";
    var doc = new JSDOMParser().parse(html);
    expect(doc.firstChild.tagName).eql("SCRIPT");
    expect(doc.firstChild.textContent).eql(
      "<div>Hello, I'm not really in a </div>"
    );
    expect(doc.firstChild.children.length).eql(0);
    expect(doc.firstChild.childNodes.length).eql(1);
  });

  it("should strip any other invalid script nodes within script tags", function () {
    var html = '<script>&lt;script src="foo.js">&lt;/script></script>';
    var doc = new JSDOMParser().parse(html);
    expect(doc.firstChild.tagName).eql("SCRIPT");
    expect(doc.firstChild.textContent).eql('<script src="foo.js"></script>');
    expect(doc.firstChild.children.length).eql(0);
    expect(doc.firstChild.childNodes.length).eql(1);
  });

  it("should not be confused by partial closing tags", function () {
    var html = "<script>var x = '&lt;script>Hi&lt;' + '/script>';</script>";
    var doc = new JSDOMParser().parse(html);
    expect(doc.firstChild.tagName).eql("SCRIPT");
    expect(doc.firstChild.textContent).eql(
      "var x = '<script>Hi<' + '/script>';"
    );
    expect(doc.firstChild.children.length).eql(0);
    expect(doc.firstChild.childNodes.length).eql(1);
  });
});

describe("Unterminated comments and tokens", function () {
  it("should discard the rest of the input after an unclosed comment", function () {
    var html = "<p>Hello</p><!-- never closed <p>World</p>";
    var doc = new JSDOMParser().parse(html);
    expect(doc.childNodes.length).eql(1);
    expect(doc.firstChild.tagName).eql("P");
    expect(doc.firstChild.textContent).eql("Hello");
  });

  it("should stop at the end of input when an unclosed comment is inside an element", function () {
    var parser = new JSDOMParser();
    parser.parse("<div><p>Hello</p><!-- never closed <p>World</p></div>");
    expect(parser.errorState).to.contain("expected '</div>'");
  });

  it("should move the cursor to the end of input when the target is missing", function () {
    // Regression test for a cursor rewind in discardTo() that caused an
    // infinite loop and unbounded memory growth.
    var parser = new JSDOMParser();
    parser.html = "<div><!-- never closed";
    parser.currentChar = 5;
    parser.discardTo("-->");
    expect(parser.currentChar).eql(parser.html.length);
  });

  it("should not rewind the parser on an unclosed comment after offset 2", function () {
    var parser = new JSDOMParser();
    var doc = parser.parse("<div><!-- never closed");
    expect(doc.childNodes.length).eql(0);
    expect(parser.errorState).to.contain("expected '</div>'");
  });

  it("should terminate on an unterminated comment token at end of input", function () {
    var parser = new JSDOMParser();
    parser.parse("<div><p>Hello</p><!--");
    expect(parser.errorState).to.contain("expected '</div>'");
  });

  it("should terminate on an unterminated markup declaration", function () {
    var parser = new JSDOMParser();
    parser.parse("<div><p>Hello</p><!doctype html");
    expect(parser.errorState).to.contain("expected '</div>'");
  });

  it("should terminate on an unterminated tag", function () {
    var parser = new JSDOMParser();
    parser.parse("<div><p>Hello</p><span");
    expect(parser.errorState).to.contain("expected '</div>'");
  });

  it("should still parse terminated comments", function () {
    var html = "<div><p>A</p><!-- a comment --><p>B</p></div>";
    var doc = new JSDOMParser().parse(html);
    var div = doc.getElementsByTagName("div")[0];
    expect(div.children.length).eql(2);
    expect(div.textContent).eql("AB");
  });
});

describe("Tag local name case handling", function () {
  it("should lowercase tag names", function () {
    var html = "<DIV><svG><clippath/></svG></DIV>";
    var doc = new JSDOMParser().parse(html);
    expect(doc.firstChild.tagName).eql("DIV");
    expect(doc.firstChild.localName).eql("div");
    expect(doc.firstChild.firstChild.tagName).eql("SVG");
    expect(doc.firstChild.firstChild.localName).eql("svg");
    expect(doc.firstChild.firstChild.firstChild.tagName).eql("CLIPPATH");
    expect(doc.firstChild.firstChild.firstChild.localName).eql("clippath");
  });
});

describe("Recovery from self-closing tags that have close tags", function () {
  it("should handle delayed closing of a tag", function () {
    var html = "<div><input><p>I'm in an input</p></input></div>";
    var doc = new JSDOMParser().parse(html);
    expect(doc.firstChild.localName).eql("div");
    expect(doc.firstChild.childNodes.length).eql(1);
    expect(doc.firstChild.firstChild.localName).eql("input");
    expect(doc.firstChild.firstChild.childNodes.length).eql(1);
    expect(doc.firstChild.firstChild.firstChild.localName).eql("p");
  });
});

describe("baseURI parsing", function () {
  it("should handle various types of relative and absolute base URIs", function () {
    function checkBase(base, expectedResult) {
      var html =
        "<html><head><base href='" + base + "'></base></head><body/></html>";
      var doc = new JSDOMParser().parse(html, "http://fakehost/some/dir/");
      expect(doc.baseURI).eql(expectedResult);
    }

    checkBase("relative/path", "http://fakehost/some/dir/relative/path");
    checkBase("/path", "http://fakehost/path");
    checkBase("http://absolute/", "http://absolute/");
    checkBase("//absolute/path", "http://absolute/path");
  });
});

describe("namespace workarounds", function () {
  it("should handle random namespace information in the serialized DOM", function () {
    var html =
      "<a0:html><a0:body><a0:DIV><a0:svG><a0:clippath/></a0:svG></a0:DIV></a0:body></a0:html>";
    var doc = new JSDOMParser().parse(html);
    var div = doc.getElementsByTagName("div")[0];
    expect(div.tagName).eql("DIV");
    expect(div.localName).eql("div");
    expect(div.firstChild.tagName).eql("SVG");
    expect(div.firstChild.localName).eql("svg");
    expect(div.firstChild.firstChild.tagName).eql("CLIPPATH");
    expect(div.firstChild.firstChild.localName).eql("clippath");
    expect(doc.documentElement).eql(doc.firstChild);
    expect(doc.body).eql(doc.documentElement.firstChild);
  });
});
