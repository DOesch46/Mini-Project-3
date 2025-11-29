//assignment manager.js


class Assignment{
constructor(assignmentName, status = "released"){
    this.assignmentName = assignmentName;
    this.status = status; //eg. 'released', 'working', 'submitted', 'final reminder', 'passed', 'failed'
    this.#grade = null;
}

//private grade field
#grade;


setGrade(grade){
    this.#grade = grade;
    //update status according to grade
    if (grade > 50){
        this.status = "passed";
    } else{
        this.status = "failed";
    }
//return grade
    return this.#grade;
}

hasGrade(){
    return this.#grade !== null;
}

getGradeValue(){
    return this.#grade;
}
}

class Student {
    constructor(fullName, email, observer){
        this.fullName = fullName;
        this.email = email;
        this.assignmentStatuses = [];
        this.overallGrade = null;
        this.observer = observer;

        this._forcedSubmitFlags = {}; // tracks reminder-forced submissions
    }

    setFullName(name){ this.fullName = name; }
    setEmail(email){ this.email = email; }

    _findAssignmentObj(name){
        return this.assignmentStatuses.find(a => a.assignmentName === name);
    }

    updateAssignmentStatus(name, grade = undefined, status = undefined){
        let a = this._findAssignmentObj(name);

        // create assignment if not found
        if (!a){
            a = new Assignment(name, status ?? "released");
            this.assignmentStatuses.push(a);
            if(this.observer) this.observer.notify(this.fullName, name, a.status);
        } else {
            if(status !== undefined){
                a.status = status;
                if(this.observer) this.observer.notify(this.fullName, name, a.status);
            }
            if(grade !== undefined){
                a.setGrade(grade);
                this.overallGrade = this.getGrade();
            }
        }
        return a;
    }

    getAssignmentStatus(name){
        const a = this._findAssignmentObj(name);
        if(!a) return "Hasn't been assigned";
        if(a.status === "passed") return "Pass";
        if(a.status === "failed") return "Fail";
        return a.status;
    }


    //student begins assignment asynchronously - work time simulated with 500ms delay
    //if a reminder is issued before delay completes, forcedSubmitFlags[name] prevents auto-submit
    async startWorking(name){
        let a = this._findAssignmentObj(name) ?? this.updateAssignmentStatus(name);

        //student starts working ->notify observer
        a.status = "working";
        if(this.observer) this.observer.notify(this.fullName, name, "working");

        //track whether reminder interrupts natural submission
        this._forcedSubmitFlags[name] = false;

        //simulated working period
        await new Promise(res => setTimeout(res, 500));

        //if reminder interrupted work, stop here
        if(this._forcedSubmitFlags[name]) return;

        //otherwise assignment auto-submits after work period
        this.submitAssignment(name);
    }

    submitAssignment(name){
        let a = this._findAssignmentObj(name);
        if (!a) a = this.updateAssignmentStatus(name);

        if(["submitted","pass","fail"].includes(a.status)) return;

        a.status = "submitted";
        if(this.observer) this.observer.notify(this.fullName, name, "submitted");

        setTimeout(() => {
            const grade = Math.floor(Math.random()*101);
            a.setGrade(grade);
            if(this.observer) this.observer.notify(this.fullName, name, a.status);
            this.overallGrade = this.getGrade();
        },500);
    }

    getGrade(){
        const graded = this.assignmentStatuses.filter(a => a.getGradeValue() !== null);
        if(graded.length === 0) return null;
        const sum = graded.reduce((t,a)=>t + a.getGradeValue(),0);
        return sum / graded.length;
    }
}

class Observer {
  // Single notify method; student is string name, assignmentName is string, status is string
  notify(studentName, assignmentName, status) {
    const prefix = "Observer →";
    // Choose phrasing according to status
    switch (status) {
      case "released":
        console.log(`${prefix} ${studentName}, ${assignmentName} has been released.`);
        break;
      case "working":
        console.log(`${prefix} ${studentName} is working on ${assignmentName}.`);
        break;
      case "submitted":
        console.log(`${prefix} ${studentName} has submitted ${assignmentName}.`);
        break;
      case "final reminder":
        console.log(`${prefix} ${studentName} has a final reminder for ${assignmentName}.`);
        break;
      case "passed":
        console.log(`${prefix} ${studentName} has passed ${assignmentName}`);
        break;
      case "failed":
        console.log(`${prefix} ${studentName} has failed ${assignmentName}`);
        break;
      default:
        // Generic notification for other statuses
        console.log(`${prefix} ${studentName}, ${assignmentName} status changed to ${status}.`);
    }
  }
}

class ClassList {
  constructor(observer) {
    this.students = [];
    this.observer = observer;
  }

  addStudent(student) {
    this.students.push(student);
    console.log(`${student.fullName} has been added to the classlist.`);
  }

  removeStudentByName(fullName) {
    const idx = this.students.findIndex((s) => s.fullName === fullName);
    if (idx >= 0) {
      this.students.splice(idx, 1);
      return true;
    }
    return false;
  }

  findStudentByName(fullName) {
    return this.students.find((s) => s.fullName === fullName) || null;
  }

  // Return list of student names who have not yet submitted assignmentName.
  // If nobody has submitted the given assignment (i.e., none have statuses submitted/passed/failed),
  // return list of student names who have any assignment that is 'released' but not yet submitted.
  findOutstandingAssignments(assignmentName) {
    // Check if any student has submitted/graded the target assignment
    const submittedStatuses = new Set(["submitted", "passed", "failed"]);
    let anySubmitted = false;
    for (const s of this.students) {
      const a = s.assignmentStatuses.find((x) => x.assignmentName === assignmentName);
      if (a && submittedStatuses.has(a.status)) {
        anySubmitted = true;
        break;
      }
    }

    if (!anySubmitted) {
      // fallback: return students who have any assignment with status 'released' and not yet submitted
      const result = [];
      for (const s of this.students) {
        const hasReleased = s.assignmentStatuses.some((x) => x.status === "released");
        if (hasReleased) result.push(s.fullName);
      }
      return result;
    }

    // Otherwise return students who haven't submitted the specific assignment (either not created or not submitted)
    const outstanding = [];
    for (const s of this.students) {
      const a = s.assignmentStatuses.find((x) => x.assignmentName === assignmentName);
      if (!a) {
        outstanding.push(s.fullName);
      } else if (!submittedStatuses.has(a.status)) {
        outstanding.push(s.fullName);
      }
    }
    return outstanding;
  }

  // releaseAssignmentsParallel(assignmentNames) -> returns a Promise that resolves when all releases done
  async releaseAssignmentsParallel(assignmentNames) {
    // For each assignment name, create a promise that releases it to all students
    const releasePromises = assignmentNames.map((assignmentName) => {
      return new Promise((resolve) => {
        // Use setTimeout 0 to simulate asynchronous parallel release
        setTimeout(() => {
          for (const s of this.students) {
            s.updateAssignmentStatus(assignmentName); // default creates assignment with 'released' and notifies
          }
          resolve();
        }, 0);
      });
    });

    // Wait for all releases to complete
    return Promise.all(releasePromises);
  }

  // sendReminder: update assignment status to 'final reminder' for all students who have not yet completed it
  // and trigger submission immediately
  sendReminder(assignmentName) {
    for (const s of this.students) {
      const assignment = s.assignmentStatuses.find((a) => a.assignmentName === assignmentName);
      // determine whether it's already completed (submitted/passed/failed)
      if (assignment && ["submitted", "passed", "failed"].includes(assignment.status)) {
        // already done -> skip
        continue;
      }
      if (!assignment) {
        // create it (released) first
        s.updateAssignmentStatus(assignmentName);
      }
      // set final reminder status and notify
      s.updateAssignmentStatus(assignmentName, undefined, "final reminder");
      // set forced submit flag so startWorking does not wait later
      s._forcedSubmitFlags[assignmentName] = true;
      // cause early submission
      s.submitAssignment(assignmentName);
    }
  }
}


// === Example Usage ===
const observer = new Observer();
const classList = new ClassList(observer);

const s1 = new Student("Alice Smith", "alice@example.com", observer);
const s2 = new Student("Bob Jones", "bob@example.com", observer);

classList.addStudent(s1);
classList.addStudent(s2);

// release assignments in parallel then trigger working and reminder as in the example
classList.releaseAssignmentsParallel(["A1", "A2"]).then(() => {
  // students start working
  s1.startWorking("A1");
  s2.startWorking("A2");

  // send reminder for A1 after 200ms which should cause an early submit for students who haven't finished
  setTimeout(() => classList.sendReminder("A1"), 200);
});
